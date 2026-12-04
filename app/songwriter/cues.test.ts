import { describe, expect, it } from "vitest";
import { cueEventsFromLines, getCueTagInfo, hasCueTag, readCueTokens, stripCueMarkers } from "./cues";

describe("a [drone] cue from before the drone was retired", () => {
  it("still lets the drum beside it fire", () => {
    const cue = readCueTokens("@0:10 [drum, drone, fade-in]");
    expect(cue).toEqual({ starts: ["drum"], stops: [], fadeIn: true, fadeOut: false });
    expect(readCueTokens("@0:20 [/drone, /drum]")!.stops).toEqual(["drum"]);
  });

  it("is still a cue, so it is stripped from the page, but cues nothing", () => {
    const line = "@0:30 [drone] [G]Driving down";
    expect(hasCueTag(line)).toBe(true);
    expect(getCueTagInfo(line)).toBeNull();
    expect(stripCueMarkers(line)).toBe("@0:30 [G]Driving down");
    expect(cueEventsFromLines([line, "@0:40 [/drone]"])).toEqual([]);
  });

  it("leaves chords and the layers that remain alone", () => {
    expect(hasCueTag("[G]Driving [D]down")).toBe(false);
    expect(getCueTagInfo("@0:00 [drum]")).toEqual({ label: "drums in", isStop: false });
  });
});
