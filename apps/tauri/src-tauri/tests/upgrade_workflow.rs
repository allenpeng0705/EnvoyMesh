//! Upgrades a stand-in app with the real updater, from files made by the release script.
#![cfg(target_os = "macos")]

use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::os::unix::fs::{symlink, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::Value;
use tauri::test::{mock_builder, mock_context, noop_assets, MockRuntime};
use tauri::App;
use tauri_plugin_updater::UpdaterExt;

const PREFIX: &str = "envoymesh";
const APP: &str = "apps/tauri";
const CONF: &str = "apps/tauri/src-tauri/tauri.conf.json";
const FILES: &[&str] = &[
    "VERSION",
    "package.json",
    "scripts/prepare-desktop-update.mjs",
    "apps/tauri/src-tauri/Cargo.toml",
    CONF,
    "apps/tauri/src-tauri/tauri.conf.full.json",
    "apps/tauri/src-tauri/tauri.conf.slim.json",
];

struct Workdir(PathBuf);

impl Drop for Workdir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn run(command: &mut Command) {
    let output = command.output().expect("command starts");
    assert!(
        output.status.success(),
        "{command:?} failed:\n{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}

fn read_json(path: &Path) -> Value {
    serde_json::from_slice(&fs::read(path).unwrap()).unwrap()
}

fn write(path: &Path, body: impl AsRef<[u8]>) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, body).unwrap();
}

fn serve(dir: PathBuf, manifest: Vec<u8>) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let origin = format!("http://{}", listener.local_addr().unwrap());
    let prefix = origin.clone();
    let manifest = String::from_utf8(manifest).unwrap();
    std::thread::spawn(move || {
        let mut value: Value = serde_json::from_str(&manifest).unwrap();
        for entry in value["platforms"].as_object_mut().unwrap().values_mut() {
            let url = entry["url"].as_str().unwrap().replace("https://github.com", &prefix);
            entry["url"] = Value::String(url);
        }
        let manifest = serde_json::to_vec(&value).unwrap();
        for stream in listener.incoming().flatten() {
            let mut reader = BufReader::new(stream.try_clone().unwrap());
            let mut line = String::new();
            if reader.read_line(&mut line).is_err() {
                continue;
            }
            let mut header = String::new();
            while reader.read_line(&mut header).unwrap_or(0) > 2 {
                header.clear();
            }
            let path = line.split_whitespace().nth(1).unwrap_or("");
            let name = path.rsplit('/').next().unwrap_or("");
            let body = if name == "latest.json" {
                Some(manifest.clone())
            } else {
                fs::read(dir.join(name)).ok()
            };
            let mut stream = stream;
            match body {
                Some(body) => {
                    let _ = write!(stream, "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
                    let _ = stream.write_all(&body);
                }
                None => {
                    let _ = write!(stream, "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                }
            }
        }
    });
    origin
}

fn installed_app(version: &str, pubkey: &str, endpoint: &str) -> App<MockRuntime> {
    let mut context = mock_context(noop_assets());
    context.package_info_mut().version = version.parse().unwrap();
    context.config_mut().plugins.0.insert(
        "updater".into(),
        serde_json::json!({ "pubkey": pubkey, "endpoints": [endpoint], "dangerousInsecureTransportProtocol": true }),
    );
    mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(context)
        .unwrap()
}

#[test]
fn an_older_app_upgrades_from_the_prepared_release() {
    let tauri_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
    let repo = tauri_dir.join("../../..").canonicalize().unwrap();
    let cli = "node_modules/@tauri-apps/cli/tauri.js";
    let Some(cli_home) = ["", APP].into_iter().find(|dir| repo.join(dir).join(cli).exists()) else {
        eprintln!("skipping: @tauri-apps/cli is not installed");
        return;
    };

    let work = Workdir(std::env::temp_dir().join(format!("{PREFIX}-upgrade-{}", std::process::id())));
    let _ = fs::remove_dir_all(&work.0);
    let sandbox = work.0.join("repo");
    for file in FILES {
        let target = sandbox.join(file);
        fs::create_dir_all(target.parent().unwrap()).unwrap();
        fs::copy(repo.join(file), target).unwrap();
    }
    symlink(repo.join(cli_home).join("node_modules"), sandbox.join(cli_home).join("node_modules")).unwrap();

    let keys = work.0.join("keys");
    fs::create_dir_all(&keys).unwrap();
    let key = keys.join(format!("{PREFIX}.key"));
    run(Command::new("node")
        .arg(sandbox.join(cli_home).join(cli))
        .args(["signer", "generate", "--ci", "-p", "test", "-w"])
        .arg(&key));
    write(&keys.join(format!("{PREFIX}.key.password")), "test");
    let pubkey = fs::read_to_string(keys.join(format!("{PREFIX}.key.pub"))).unwrap().trim().to_string();

    for file in FILES.iter().filter(|file| file.contains("tauri.conf")) {
        let mut conf = read_json(&sandbox.join(file));
        if conf["plugins"]["updater"].is_object() {
            conf["plugins"]["updater"]["pubkey"] = Value::String(pubkey.clone());
            fs::write(sandbox.join(file), serde_json::to_vec(&conf).unwrap()).unwrap();
        }
    }
    let conf = read_json(&sandbox.join(CONF));
    let next = conf["version"].as_str().unwrap().to_string();
    let product = conf["productName"].as_str().unwrap();

    let (arch, cpu) = if cfg!(target_arch = "aarch64") { ("arm64", 0x0100_000c_u32) } else { ("x64", 0x0100_0007_u32) };
    let source = work.0.join("source");
    let contents = source.join(format!("{product}.app/Contents"));
    write(
        &contents.join("Info.plist"),
        format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<plist version=\"1.0\"><dict>\
             <key>CFBundleShortVersionString</key><string>{next}</string>\
             <key>CFBundleIdentifier</key><string>{}</string>\
             <key>CFBundleExecutable</key><string>app</string></dict></plist>\n",
            conf["identifier"].as_str().unwrap()
        ),
    );
    let mut header = [0u8; 32];
    header[0..4].copy_from_slice(&0xfeed_facf_u32.to_le_bytes());
    header[4..8].copy_from_slice(&cpu.to_le_bytes());
    header[12..16].copy_from_slice(&2u32.to_le_bytes());
    let binary = contents.join("MacOS/app");
    write(&binary, header);
    fs::set_permissions(&binary, fs::Permissions::from_mode(0o755)).unwrap();
    // A symlink, as bundled frameworks have.
    symlink("Info.plist", contents.join("link")).unwrap();

    let release = work.0.join("release");
    fs::create_dir_all(&release).unwrap();
    let dmg = release.join(format!("{PREFIX}-desktop-{next}-macos-{arch}.dmg"));
    run(Command::new("hdiutil").args(["makehybrid", "-quiet", "-hfs", "-o"]).arg(&dmg).arg(&source));

    let mut prepare = Command::new("node");
    prepare
        .arg(sandbox.join("scripts/prepare-desktop-update.mjs"))
        .args(["--release", "--allow-missing", "--notes", "Faster startup", "--dir"])
        .arg(&release)
        .env("TAURI_UPDATER_KEY_DIR", &keys);
    for name in [
        "TAURI_UPDATER_KEY_PATH",
        "TAURI_SIGNING_PRIVATE_KEY",
        "TAURI_SIGNING_PRIVATE_KEY_PATH",
        "TAURI_SIGNING_PRIVATE_KEY_PASSWORD",
        "OUT_DIR",
        &format!("{}_RELEASE_TAG", PREFIX.to_uppercase()),
    ] {
        prepare.env_remove(name);
    }
    run(&mut prepare);

    let origin = serve(release.clone(), fs::read(release.join("latest.json")).unwrap());
    let endpoint = format!("{origin}/latest.json");

    let old_exe = work.0.join(format!("Applications/{product}.app/Contents/MacOS/app"));
    write(&old_exe, "old");
    let old_app = old_exe.ancestors().nth(3).unwrap().to_path_buf();
    write(&old_app.join("Contents/stale"), "old");

    let app = installed_app("0.0.1", &pubkey, &endpoint);
    tauri::async_runtime::block_on(async {
        let update = app
            .updater_builder()
            .no_proxy()
            .executable_path(&old_exe)
            .build()
            .unwrap()
            .check()
            .await
            .unwrap()
            .expect("an update is offered");
        assert_eq!(update.version, next);
        assert_eq!(update.body.as_deref(), Some("Faster startup"));
        assert!(update.download_url.path().ends_with(".app.tar.gz"));

        let archive = release.join(update.download_url.path().rsplit('/').next().unwrap());
        let original = fs::read(&archive).unwrap();
        fs::write(&archive, [original.as_slice(), b"x"].concat()).unwrap();
        assert!(update.download(|_, _| {}, || {}).await.is_err(), "a changed download is refused");
        fs::write(&archive, original).unwrap();

        let bytes = update.download(|_, _| {}, || {}).await.unwrap();
        update.install(bytes).unwrap();
    });

    assert_eq!(fs::read(&old_exe).unwrap(), header);
    assert_eq!(fs::metadata(&old_exe).unwrap().permissions().mode() & 0o111, 0o111);
    assert_eq!(fs::read_link(old_app.join("Contents/link")).unwrap(), Path::new("Info.plist"));
    assert!(!old_app.join("Contents/stale").exists());
    assert!(fs::read_to_string(old_app.join("Contents/Info.plist")).unwrap().contains(&format!(">{next}<")));

    let upgraded = installed_app(&next, &pubkey, &endpoint);
    let again = tauri::async_runtime::block_on(upgraded.updater_builder().no_proxy().build().unwrap().check()).unwrap();
    assert!(again.is_none());
}
