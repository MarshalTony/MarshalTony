import { describe, expect, it } from "vitest";
import { coverage, normTopic, parseTerm } from "@/lib/curriculum";

describe("normTopic", () => {
  it("ignores case, numbering, spaces and full stops", () => {
    expect(normTopic("1. Weather and  Climate.")).toBe("weather and climate");
    expect(normTopic("Topic 3: Cells")).toBe("cells");
    expect(normTopic("Data collection")).toBe("data collection");
  });
});

describe("parseTerm", () => {
  it("reads the usual ways of writing a term", () => {
    expect(parseTerm("1")).toBe(1);
    expect(parseTerm("Term 2")).toBe(2);
    expect(parseTerm("T3")).toBe(3);
    expect(parseTerm("three")).toBe(3);
    expect(parseTerm("")).toBeNull();
    expect(parseTerm("any")).toBeNull();
    expect(parseTerm("4")).toBe("invalid");
    expect(parseTerm("x")).toBe("invalid");
  });
});

describe("coverage", () => {
  const topics = [
    { id: "a", name: "Introduction to Biology", term: 1, order: 1 },
    { id: "b", name: "Cells", term: 1, order: 2 },
    { id: "c", name: "Classification", term: 2, order: 1 },
    { id: "d", name: "Safety in the lab", term: null, order: 1 },
  ];
  it("matches chapters by link or by name and lists what is not assessed", () => {
    const cov = coverage(topics, [
      { id: "x", title: "Anything", topicId: "a", scores: 40 },
      { id: "y", title: "2. cells", topicId: null, scores: 0 },
      { id: "z", title: "Revision", topicId: null, scores: 3 },
    ], 1);
    expect(cov.planned.map((p) => [p.topic.id, p.chapter?.id ?? null])).toEqual([["a", "x"], ["b", "y"]]);
    expect(cov.assessed).toBe(2);
    expect(cov.other.map((o) => o.id)).toEqual(["z"]);
  });
  it("counts 'any term' and other-term topics only when assessed", () => {
    const cov = coverage(topics, [{ id: "x", title: "Safety in the lab", topicId: null, scores: 1 }, { id: "w", title: "Classification", topicId: null, scores: 1 }], 1);
    expect(cov.planned.map((p) => p.topic.id)).toEqual(["a", "b", "d", "c"]);
    expect(cov.assessed).toBe(2);
  });
});
