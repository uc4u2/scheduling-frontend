const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(
  path.resolve(__dirname, "NewManagementDashboard.js"),
  "utf8"
);

describe("mobile manager navigation layout", () => {
  it("keeps the shift toolbar in normal flow below the header and wraps actions on tablets", () => {
    const teamView = source.slice(source.indexOf('case "team":'), source.indexOf('case "team-activity":'));
    expect(teamView).toContain("<Team token={token} canMove=");
    expect(teamView).not.toMatch(/\b(?:mt|marginTop)\s*:/);

    const team = fs.readFileSync(path.resolve(__dirname, "pages/sections/Team.js"), "utf8");
    const toolbar = team.slice(team.indexOf("Shift Management\n"), team.indexOf('<Tab value="schedule"'));
    expect(toolbar).toContain('flexWrap: "wrap"');
    expect(toolbar).not.toContain("overflowX:");
    const controls = team.slice(team.indexOf('id="shift-team-department"'), team.indexOf("Filters & templates"));
    expect(controls).toContain('disabled={rosterStatus !== "ready"}');
    expect(controls).toContain("onClick={handleOpenAssignShift}");
    expect(team).toContain("if (!selectedRecruiters.length) {");
    expect(team).toContain("employeePickerRef.current?.click()");
  });

  it("keeps the AI Assistant between Website and Offers and supports a collapsed menu", () => {
    const config = source.slice(source.indexOf("const menuConfig = ["), source.indexOf("const hrMenuConfig"));
    const keys = [...config.matchAll(/key: "([^"]+)"/g)].map(match => match[1]);
    expect(keys.slice(keys.indexOf("website-pages"), keys.indexOf("tickets") + 1)).toEqual([
      "website-pages", "ai-assistant", "offers", "roles-permissions", "tickets",
    ]);
    expect(source).toContain('aria-label={item.navLabel || item.label}');
    expect(source).toMatch(/case "ai-assistant":\s+return <SettingsAiAssistants \/>/);
    expect(source).toMatch(/supportMode\s+\? menuConfig.filter\(item => !\["roles-permissions", "ai-assistant"\]/);
  });

  it("uses one bounded touch-scroll region that keeps the final tools reachable", () => {
    expect(source).toMatch(/@supports \(height: 100dvh\)/);
    expect(source).toMatch(/display: "flex",\s+flexDirection: "column",\s+overflow: "hidden"/);
    expect(source).toMatch(/flex: "1 1 auto",\s+minHeight: 0/);
    expect(source).toMatch(/overscrollBehaviorY: "contain"/);
    expect(source).toMatch(/WebkitOverflowScrolling: "touch"/);
    expect(source).toMatch(/safe-area-inset-bottom/);
    expect(source).not.toMatch(
      /flexGrow: 1, display: "flex", flexDirection: "column", height: "100%", overflowY: "auto"/
    );
  });
});
