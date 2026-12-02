import { describe, expect, it } from "vitest";
import {
  collectPublicLibraryTopics,
  publicLibraryTopicForTitle,
} from "../src/public-library-topics.js";

describe("public-library-topics", () => {
  it("builds interest topics from titles", () => {
    const topic = publicLibraryTopicForTitle("Rust async patterns");
    expect(topic).toBeTruthy();
    expect(topic).toMatch(/^interest:/);
  });

  it("only collects public published titles", () => {
    const topics = collectPublicLibraryTopics([
      { title: "Open notes", sensitivity: "public", published: true },
      { title: "Secret diary", sensitivity: "private", published: true },
      { title: "Draft", sensitivity: "public", published: false },
      { title: "Friends only", sensitivity: "friends", published: true },
    ]);
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatch(/open|notes/i);
  });

  it("dedupes titles and respects the limit", () => {
    const topics = collectPublicLibraryTopics(
      [
        { title: "Same Title", sensitivity: "public", published: true },
        { title: "Same Title", sensitivity: "public", published: true },
        { title: "Other Title", sensitivity: "public", published: true },
      ],
      1,
    );
    expect(topics).toHaveLength(1);
  });
});
