import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Collapse,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  Drawer,
  Divider,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  Pagination,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { DateTime } from "luxon";
import { api, smartShifts } from "../../../utils/api";
import { isoFromParts } from "../../../utils/datetime";
import ThemedDateField, { ThemedTimeField } from "../../../components/ui/ThemedDateField";
import ShiftAdminAuditTimeline from "../ShiftAdminAuditTimeline";
import { teamDates, displayDate } from "./TeamSchedule";
import TeamAvailabilitySetup from "./TeamAvailabilitySetup";
import {
  availabilityIndex, canApplySuggestion, endDateForWeeks, explainWarnings,
  availabilityBatches, MAX_SUGGEST_RANGE_WEEKS, plannerSelection, rangeSpanDays, saveAvailabilityBatches,
} from "./smartShiftPlanning";
import TutorialHelpCard from "../../../components/tutorials/TutorialHelpCard";
import { SHIFT_MANAGEMENT_TUTORIAL_GROUP } from "../../../tutorials/appTutorialCatalog";

const ALL_EMPLOYEES_VALUE = "__ALL_EMPLOYEES__";
const DEFAULT_VISIBLE_SUGGESTIONS = 50;
const RUNS_PAGE_SIZE = 20;
const MAX_SUGGEST_RANGE_DAYS = 366;

const DEFAULT_COVERAGE = {
  coverage_id: "",
  location_id: "",
  role_key: "",
  days_of_week: [0, 1, 2, 3, 4],
  timezone: "",
  start_time: "09:00",
  end_time: "17:00",
  headcount: 1,
  break_strategy: "fixed_time",
  break_minutes: 30,
  break_paid: false,
};

const DOW = [
  { value: 0, label: "Mon" },
  { value: 1, label: "Tue" },
  { value: 2, label: "Wed" },
  { value: 3, label: "Thu" },
  { value: 4, label: "Fri" },
  { value: 5, label: "Sat" },
  { value: 6, label: "Sun" },
];
const DOW_LABEL_BY_VALUE = new Map(DOW.map((d) => [Number(d.value), d.label]));

const toDefaultRangeStart = () => DateTime.local().startOf("week").toFormat("yyyy-MM-dd");
const toDefaultRangeEnd = () => DateTime.local().startOf("week").plus({ days: 6 }).toFormat("yyyy-MM-dd");

const detectTimezone = () => {
  try {
    return (
      localStorage.getItem("timezone") ||
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      "America/Toronto"
    );
  } catch {
    return "America/Toronto";
  }
};

const toSuggestionDateTime = (date, hhmm, timezone) => {
  try {
    const iso = isoFromParts(date, hhmm, timezone || "UTC");
    const dt = DateTime.fromISO(iso, { setZone: true });
    return dt.isValid ? dt.toFormat("ccc, LLL d • HH:mm ZZZZ") : `${date} ${hhmm}`;
  } catch {
    return `${date} ${hhmm}`;
  }
};

const toWeekKey = (dt) => `${dt.weekYear}-W${String(dt.weekNumber).padStart(2, "0")}`;

const normalizeIdList = (values) =>
  (Array.isArray(values) ? values : [])
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v));

const buildWeekKeysInRange = (startDate, endDate) => {
  const start = DateTime.fromISO(startDate || "");
  const end = DateTime.fromISO(endDate || "");
  if (!start.isValid || !end.isValid || end < start) return [];
  let cursor = start.startOf("day");
  const last = end.startOf("day");
  const out = new Set();
  while (cursor <= last) {
    out.add(toWeekKey(cursor));
    cursor = cursor.plus({ days: 1 });
  }
  return Array.from(out).sort();
};

const toPlannerWeekday = (dt) => {
  if (!dt?.isValid) return null;
  return (Number(dt.weekday) + 6) % 7;
};

const toCoverageRowKey = (row, idx) => row?.coverage_id || `coverage-${idx + 1}`;

const buildWeekLabel = (weekKey) => {
  const [yearPart, weekPart] = String(weekKey || "").split("-W");
  const year = Number(yearPart);
  const week = Number(weekPart);
  if (!Number.isFinite(year) || !Number.isFinite(week)) return String(weekKey || "Week");
  const start = DateTime.fromObject({ weekYear: year, weekNumber: week, weekday: 1 });
  const end = start.plus({ days: 6 });
  if (!start.isValid || !end.isValid) return `Week ${week}`;
  return `Week ${week} (${start.toFormat("LLL d")} - ${end.toFormat("LLL d")})`;
};

const hasSuggestionWarnings = (suggestion) =>
  Array.isArray(suggestion?.conflicts) && suggestion.conflicts.length > 0;

const formatLeaveConflictReason = (conflict = {}) => {
  const leaveType = conflict.leave_type ? String(conflict.leave_type).replace(/_/g, " ") : "leave";
  const status = conflict.leave_status || "leave";
  const minutes = Number(conflict.overlap_minutes || 0);
  const hoursLabel = minutes > 0 ? ` (${(minutes / 60).toFixed(minutes % 60 ? 2 : 0)}h overlap)` : "";
  const prefix = conflict.blocking ? "Blocked" : "Warning";
  const base =
    conflict.message ||
    (conflict.reason === "pending_leave_warning"
      ? "Pending leave overlaps this shift window."
      : "Leave overlaps this shift window.");
  const conservative = conflict.time_unspecified
    ? " Time was not specified, so Smart Shift treats the full day as unavailable."
    : "";
  return `${prefix}: ${leaveType} ${status}${hoursLabel}. ${base}${conservative}`;
};

const SmartShiftPlannerPanel = ({ recruiters = [], departments = [], shifts = [], onApplied }) => {
  const autoTimezone = useMemo(() => detectTimezone(), []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [suggestWarning, setSuggestWarning] = useState("");

  const [range, setRange] = useState({
    start_date: toDefaultRangeStart(),
    end_date: toDefaultRangeEnd(),
    timezone: autoTimezone,
  });

  const [coverage, setCoverage] = useState([{ ...DEFAULT_COVERAGE, timezone: autoTimezone }]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState([]);
  const [runDemand, setRunDemand] = useState(null);
  const [latestRun, setLatestRun] = useState(null);
  const [runs, setRuns] = useState([]);
  const [runDetail, setRunDetail] = useState(null);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runsStatusFilter, setRunsStatusFilter] = useState("all");
  const [runsSearch, setRunsSearch] = useState("");
  const [runsTotal, setRunsTotal] = useState(0);
  const [runsPage, setRunsPage] = useState(1);
  const [runsPageSize, setRunsPageSize] = useState(RUNS_PAGE_SIZE);
  const [runsExpanded, setRunsExpanded] = useState(false);
  const [selectedRunIds, setSelectedRunIds] = useState([]);

  const [includeRecruiterIds, setIncludeRecruiterIds] = useState(null);
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [targetShiftsPerWeek, setTargetShiftsPerWeek] = useState(1);
  const [onlyWithAvailability, setOnlyWithAvailability] = useState(false);
  const [includeManagers, setIncludeManagers] = useState(false);

  const [showUnscheduled, setShowUnscheduled] = useState(false);
  const availabilityRequest = useRef(0);
  const [availabilityData, setAvailabilityData] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmedRules, setConfirmedRules] = useState(0);
  const [availabilitySkips, setAvailabilitySkips] = useState([]);
  const savingAvailability = useRef(false);
  const coverageRef = useRef(null);
  const reviewRef = useRef(null);
  const runRequest = useRef(0);

  const [groupMode, setGroupMode] = useState("week");
  const [weekFocus, setWeekFocus] = useState("current");
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [warningsOnly, setWarningsOnly] = useState(false);
  const [hideManagerSuggestions, setHideManagerSuggestions] = useState(false);
  const [suggestionEmployeeFilter, setSuggestionEmployeeFilter] = useState("");
  const [visibleSuggestionCount, setVisibleSuggestionCount] = useState(DEFAULT_VISIBLE_SUGGESTIONS);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [managerOnlyBlockInfo, setManagerOnlyBlockInfo] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportData, setReportData] = useState(null);
  const [reportTab, setReportTab] = useState("summary");
  const [reportRecruiterId, setReportRecruiterId] = useState("");
  const [reportDepartmentId, setReportDepartmentId] = useState("");
  const [reportEmployeeIds, setReportEmployeeIds] = useState([]);
  const [reportOverrideLoading, setReportOverrideLoading] = useState(false);
  const [reportOverrideByRecruiter, setReportOverrideByRecruiter] = useState({});
  const [hideEmployeeAvailabilityTab, setHideEmployeeAvailabilityTab] = useState(false);
  const [policyError, setPolicyError] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [smartShiftAuditRunId, setSmartShiftAuditRunId] = useState(null);
  const [smartShiftAuditOpen, setSmartShiftAuditOpen] = useState(false);

  const recruiterNameById = useMemo(() => {
    const map = new Map();
    recruiters.forEach((r) => {
      map.set(Number(r.id), r.name || `${r.first_name || ""} ${r.last_name || ""}`.trim());
    });
    return map;
  }, [recruiters]);
  const recruiterById = useMemo(() => {
    const map = new Map();
    recruiters.forEach((r) => {
      map.set(Number(r.id), r);
    });
    return map;
  }, [recruiters]);

  const filteredRecruiters = useMemo(() => {
    if (!selectedDepartment) return recruiters;
    return recruiters.filter((r) => String(r.department_id || "") === String(selectedDepartment));
  }, [recruiters, selectedDepartment]);
  const selectableRecruiters = useMemo(
    () => filteredRecruiters.filter(r => !r.archived_at && r.status !== "archived" &&
      (includeManagers || !Boolean(r.is_manager))),
    [filteredRecruiters, includeManagers]
  );

  const weekKeysInRange = useMemo(
    () => buildWeekKeysInRange(range.start_date, range.end_date),
    [range.start_date, range.end_date]
  );

  const scopeRecruiterIds = useMemo(
    () => new Set(selectableRecruiters.map((r) => Number(r.id))),
    [selectableRecruiters]
  );

  const availability = useMemo(() => availabilityData
    ? availabilityIndex(availabilityData.rules, availabilityData.exceptions, range) : null,
    [availabilityData, range]);
  const { selected: effectiveRecruiterIds, eligible: effectiveSuggestRecruiterIds, excluded } = useMemo(
    () => plannerSelection(selectableRecruiters, includeRecruiterIds, onlyWithAvailability, availability),
    [selectableRecruiters, includeRecruiterIds, onlyWithAvailability, availability]
  );
  const allFilteredSelected = selectableRecruiters.length > 0 && effectiveRecruiterIds.length === selectableRecruiters.length;
  const checkingAvailability = onlyWithAvailability && !availability;
  const readyCount = availability ? effectiveRecruiterIds.filter(id => availability.submitted.has(id)).length : null;
  const availabilityLabel = id => {
    if (availabilityLoading) return "Checking availability…";
    if (!availability) return "Availability unknown";
    return availability.submitted.has(Number(id)) ? "Availability on file" : "No active availability on file";
  };

  const { scheduledRecruiterIds, recruiterWeekShiftCounts } = useMemo(() => {
    const scheduledSet = new Set();
    const byRecruiter = new Map();
    const start = range.start_date || "";
    const end = range.end_date || "";

    shifts.forEach((s) => {
      const rid = Number(s?.recruiter_id);
      if (!scopeRecruiterIds.has(rid)) return;

      const dateStr =
        (s?.date && String(s.date).slice(0, 10)) ||
        (() => {
          const dt = DateTime.fromISO(String(s?.clock_in || ""));
          return dt.isValid ? dt.toFormat("yyyy-MM-dd") : "";
        })();

      if (!dateStr) return;
      if (start && dateStr < start) return;
      if (end && dateStr > end) return;

      scheduledSet.add(rid);
      const dt = DateTime.fromISO(dateStr);
      const wk = dt.isValid ? toWeekKey(dt) : null;
      if (!wk) return;
      if (!byRecruiter.has(rid)) byRecruiter.set(rid, {});
      const rec = byRecruiter.get(rid);
      rec[wk] = (rec[wk] || 0) + 1;
    });

    return { scheduledRecruiterIds: scheduledSet, recruiterWeekShiftCounts: byRecruiter };
  }, [shifts, scopeRecruiterIds, range.start_date, range.end_date]);

  const unscheduledRecruiters = useMemo(
    () => selectableRecruiters.filter((r) => !scheduledRecruiterIds.has(Number(r.id))),
    [selectableRecruiters, scheduledRecruiterIds]
  );

  const { fullScheduledCount, partialScheduledCount, belowTargetRecruiters } = useMemo(() => {
    let full = 0;
    let partial = 0;
    const below = [];
    const target = Math.max(1, Number(targetShiftsPerWeek) || 1);

    selectableRecruiters.forEach((r) => {
      const rid = Number(r.id);
      const weekCounts = recruiterWeekShiftCounts.get(rid) || {};
      if (!weekKeysInRange.length) {
        below.push(r);
        return;
      }

      let weeksMeetingTarget = 0;
      let anyShift = false;
      weekKeysInRange.forEach((wk) => {
        const c = Number(weekCounts[wk] || 0);
        if (c > 0) anyShift = true;
        if (c >= target) weeksMeetingTarget += 1;
      });

      if (weeksMeetingTarget === weekKeysInRange.length) full += 1;
      else if (anyShift) partial += 1;

      if (weeksMeetingTarget < weekKeysInRange.length) below.push(r);
    });

    return { fullScheduledCount: full, partialScheduledCount: partial, belowTargetRecruiters: below };
  }, [selectableRecruiters, recruiterWeekShiftCounts, weekKeysInRange, targetShiftsPerWeek]);
  const gapIds = belowTargetRecruiters.map(r => Number(r.id)).filter(id => effectiveSuggestRecruiterIds.includes(id));

  const loadAvailabilityPresence = useCallback(async () => {
    const request = ++availabilityRequest.current;
    setAvailabilityLoading(true);
    setAvailabilityData(null);
    try {
      const [rulesRes, exceptionsRes] = await Promise.all([
        api.get("/api/smart-shifts/availability-rules"),
        api.get("/api/smart-shifts/exceptions"),
      ]);
      const rules = rulesRes?.data?.items;
      const exceptions = exceptionsRes?.data?.items;
      if (!Array.isArray(rules) || !Array.isArray(exceptions)) throw new Error("Incomplete availability response");
      if (request === availabilityRequest.current) setAvailabilityData({ rules, exceptions });
    } catch {
      if (request === availabilityRequest.current) setAvailabilityData(null);
    } finally {
      if (request === availabilityRequest.current) setAvailabilityLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAvailabilityPresence();
  }, [loadAvailabilityPresence]);

  const loadManagerPolicy = useCallback(async () => {
    setPolicyLoading(true);
    try {
      const { data } = await smartShifts.manager.getPolicy();
      setPolicyError(false);
      setHideEmployeeAvailabilityTab(Boolean(data?.hide_employee_availability_tab));
    } catch {
      setPolicyError(true);
    } finally {
      setPolicyLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManagerPolicy();
  }, [loadManagerPolicy]);

  const currentWeekKey = useMemo(() => {
    const dt = DateTime.fromISO(latestRun?.range?.start_date || range.start_date || "");
    return dt.isValid ? toWeekKey(dt) : "";
  }, [latestRun, range.start_date]);

  const buildPayload = () => {
    const normalizedCoverage = coverage
      .filter((c) => c.start_time && c.end_time && Number(c.headcount || 0) > 0)
      .map((c, idx) => ({
        coverage_id: c.coverage_id || `coverage-${idx + 1}`,
        location_id: c.location_id ? Number(c.location_id) : null,
        role_key: c.role_key || null,
        days_of_week: c.days_of_week,
        timezone: c.timezone || range.timezone || autoTimezone,
        shifts: [
          {
            start_time: c.start_time,
            end_time: c.end_time,
            headcount: Number(c.headcount || 1),
            break_policy: {
              strategy: c.break_strategy,
              minutes: Number(c.break_minutes || 30),
              paid: Boolean(c.break_paid),
            },
          },
        ],
      }));

    return {
      range,
      coverage: normalizedCoverage,
      filters: {
        include_recruiter_ids: effectiveSuggestRecruiterIds,
        respect_leaves: true,
        respect_existing_shifts: true,
        respect_break_policy: true,
        allow_overtime: false,
        max_weekly_hours_default: 40,
        min_rest_hours_default: 11,
      },
      options: {
        mode: "preview",
        max_suggestions: 500,
      },
    };
  };

  const applyCoveragePreset = () => {
    setCoverage([
      {
        ...DEFAULT_COVERAGE,
        coverage_id: "weekday-core",
        days_of_week: [0, 1, 2, 3, 4],
        start_time: "09:00",
        end_time: "17:00",
        headcount: 1,
        timezone: range.timezone || autoTimezone,
      },
    ]);
  };

  const applyRangeByWeeks = weeks => {
    const end = endDateForWeeks(range.start_date, weeks);
    if (end) setRange(prev => ({ ...prev, end_date: end }));
  };

  const fetchRuns = useCallback(
    async ({ page = runsPage, limit = runsPageSize } = {}) => {
      const request = ++runRequest.current;
      setRunsLoading(true);
      try {
        const nextOffset = Math.max(0, (Number(page) - 1) * Number(limit));
        const { data } = await smartShifts.manager.listRuns({
          limit,
          offset: nextOffset,
          status: runsStatusFilter,
          q: runsSearch,
        });
        if (request !== runRequest.current) return;
        const items = Array.isArray(data?.items) ? data.items : [];
        const total = Number(data?.paging?.total || 0);
        setRuns(items);
        setRunsTotal(total);
      } catch (e) {
        if (request === runRequest.current) setError("Failed to load runs.");
      } finally {
        if (request === runRequest.current) setRunsLoading(false);
      }
    },
    [runsPage, runsPageSize, runsSearch, runsStatusFilter]
  );

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  useEffect(() => {
    setSelectedRunIds((prev) => prev.filter((runId) => runs.some((r) => r.run_id === runId)));
  }, [runs]);

  const handleSuggest = async ({ onlyBelowTarget = false, nonManagersOnly = false } = {}) => {
    setLoading(true);
    setError("");
    setSuccess("");
    setSuggestWarning("");
    setManagerOnlyBlockInfo(null);
    try {
      const payload = buildPayload();
      const spanDays = rangeSpanDays(payload.range.start_date, payload.range.end_date);
      if (spanDays === null || spanDays < 1) {
        throw new Error("Choose a valid planning range.");
      }
      if (spanDays > MAX_SUGGEST_RANGE_DAYS) {
        throw new Error(`Planning range cannot exceed ${MAX_SUGGEST_RANGE_DAYS} days.`);
      }
      if (onlyBelowTarget) payload.filters.include_recruiter_ids = gapIds;
      if (nonManagersOnly) {
        payload.filters.include_recruiter_ids = effectiveSuggestRecruiterIds.filter(id => !recruiterById.get(id)?.is_manager);
      }
      if (!payload.coverage.length) throw new Error("Add at least one valid coverage row.");
      if (!payload.filters.include_recruiter_ids?.length) {
        throw new Error("Select eligible employees and check their availability before generating suggestions.");
      }

      const { data } = await smartShifts.manager.suggest(payload);
      const list = Array.isArray(data?.suggestions) ? data.suggestions : [];
      const apiWarnings = Array.isArray(data?.warnings) ? data.warnings : [];
      const maxSuggestionsReached = apiWarnings.some((w) =>
        String(w?.message || "").toLowerCase().includes("max_suggestions reached")
      );
      const explanations = explainWarnings(apiWarnings, payload.filters.include_recruiter_ids, availability);
      const requestedSeats = plannerDemandSummary.requestedSeats;
      const warningMessages = [];
      setRunDetail(null);
      setRunDemand({ requestedSeats, rows: coverage, range, details: plannerDemandSummary.rows });
      setWeekFocus("current");
      setLatestRun(data?.run || null);
      setSuggestions(list);
      setSelectedSuggestionIds(list.filter(canApplySuggestion).map(s => s.suggestion_id));
      setVisibleSuggestionCount(DEFAULT_VISIBLE_SUGGESTIONS);
      if (!list.length && !explanations.length) warningMessages.push("No suggestions were generated. Review availability and coverage.");
      if (maxSuggestionsReached) {
        warningMessages.push(
          `Preview limited to the first ${payload.options.max_suggestions} suggestions for this run. Narrow the planning range, employee filter, or coverage rows for a more focused result.`
        );
      } else if (isLongPlanningRange) {
        warningMessages.push(
          "Long planning ranges run in preview mode first. If the result is broader than expected, tighten the date window or department filter before applying shifts."
        );
      }
      if (requestedSeats > 0 && list.length < requestedSeats) {
        const selectedEmployeeCount = payload.filters.include_recruiter_ids?.length || 0;
        if (selectedEmployeeCount < plannerDemandSummary.maxHeadcount) {
          warningMessages.push(
            `One shift needs ${plannerDemandSummary.maxHeadcount} people. This run includes ${selectedEmployeeCount}.`
          );
        }
      }
      warningMessages.push(...explanations);
      setSuggestWarning(warningMessages.join("\n"));
      reviewRef.current?.focus();

      await fetchRuns({ page: 1, limit: runsPageSize });
    } catch (e) {
      setError(e?.response?.data?.message || (e.response ? "Could not generate suggestions. Check the planning dates and coverage, then try again." : e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!latestRun?.run_id) {
      setError("Generate suggestions first.");
      return;
    }
    if (!selectedSuggestionIds.length) {
      setError("Select at least one suggestion.");
      return;
    }
    if (!selectedSuggestions.length) return;
    const selectedRecruiterIds = Array.from(
      new Set(
        selectedSuggestions
          .map((s) => Number(s?.recruiter_id))
          .filter((rid) => Number.isFinite(rid))
      )
    );
    const excludedManagerSelected =
      !includeManagers &&
      selectedRecruiterIds.length > 0 &&
      selectedRecruiterIds.some((rid) => Boolean(recruiterById.get(Number(rid))?.is_manager));
    if (excludedManagerSelected) {
      const managerNames = selectedRecruiterIds
        .filter(id => recruiterById.get(id)?.is_manager)
        .map((rid) => recruiterNameById.get(Number(rid)) || `#${rid}`)
        .join(", ");
      setError("");
      setManagerOnlyBlockInfo({ managerNames });
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const { data } = await smartShifts.manager.apply({
        run_id: latestRun.run_id,
        selected_suggestion_ids: selectedSuggestions.map(s => s.suggestion_id),
        apply_options: {
          dry_run: false,
          on_conflict: "skip",
          enforce_overlap_checks: true,
          enforce_leave_conflicts: true,
        },
      });

      const failedRows = Array.isArray(data?.failed) ? data.failed : [];
      const appliedRows = Array.isArray(data?.applied) ? data.applied : [];
      const leaveFailureMessages = failedRows
        .filter((row) => row?.error_code === "leave_conflict" || Array.isArray(row?.leave_conflicts))
        .map((row) => {
          const details = (row.leave_conflicts || []).map(formatLeaveConflictReason).join(" ");
          return details || "Leave conflict blocked this suggestion.";
        })
        .filter(Boolean);
      const leaveWarningMessages = appliedRows
        .flatMap((row) => (Array.isArray(row?.leave_warnings) ? row.leave_warnings : []))
        .map(formatLeaveConflictReason)
        .filter(Boolean);
      setSuccess(`Applied ${data?.run?.applied_count || 0} shift(s), failed ${data?.run?.failed_count || 0}.`);
      if (leaveFailureMessages.length || leaveWarningMessages.length) {
        setSuggestWarning(
          [
            leaveFailureMessages.length ? `Blocked by leave: ${leaveFailureMessages.join(" ")}` : "",
            leaveWarningMessages.length ? `Leave warnings applied: ${leaveWarningMessages.join(" ")}` : "",
          ]
            .filter(Boolean)
            .join(" ")
        );
      }
      setSelectedSuggestionIds([]);
      setLatestRun(previous => ({ ...previous, ...data?.run }));
      if (onApplied) onApplied();

      await fetchRuns({ page: 1, limit: runsPageSize });
      if (latestRun?.run_id) {
        const detail = await smartShifts.manager.getRun(latestRun.run_id);
        setRunDetail(detail?.data || null);
        setLatestRun(detail?.data?.run || null);
        setSuggestions(detail?.data?.suggestions || []);
        setSelectedSuggestionIds([]);
      }
    } catch (e) {
      setError(e?.response?.data?.message || "Could not apply the selected shifts. Review the run before trying again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAvailability = async review => {
    if (savingAvailability.current) return;
    savingAvailability.current = true;
    setLoading(true);
    setConfirmedRules(0);
    setAvailabilitySkips([]);
    setError("");
    setSuccess("");
    try {
      const batches = availabilityBatches(review);
      const result = await saveAvailabilityBatches(
        batches, smartShifts.manager.createAvailabilityBatch, setConfirmedRules
      );
      const total = review.ids.length * review.days.length;
      setAvailabilitySkips(result.skipped);
      const summary = `Created ${result.created} rules for ${result.affected} employees. Checked ${result.confirmed} of ${total} requested. Existing: ${result.existing}. Conflicts: ${result.conflicts}. Rejected: ${result.rejected}.`;
      if (result.stopped) {
        const outcome = result.failureStatus === 404
          ? "Check employee access and whether bulk availability is available."
          : "The last batch could not be confirmed.";
        setError(`${summary} ${outcome} Remaining batches stopped. Review refreshed availability before retrying.`);
      } else if (result.rejected || result.conflicts || result.created !== review.plan.length) {
        setError(`${summary} Some reviewed rules could not be created. Check availability before retrying.`);
      } else {
        setSuccess(summary);
      }
    } finally {
      setSetupOpen(false);
      await loadAvailabilityPresence();
      savingAvailability.current = false;
      setLoading(false);
    }
  };

  const loadRunDetail = async (runId) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await smartShifts.manager.getRun(runId);
      const list = Array.isArray(data?.suggestions) ? data.suggestions : [];
      setRunDetail(data || null);
      setRunDemand(null);
      setWeekFocus("current");
      setSuggestWarning("");
      setManagerOnlyBlockInfo(null);
      setSuccess("");
      setLatestRun(data?.run || null);
      setSuggestions(list);
      setSelectedSuggestionIds(
        list
          .filter(canApplySuggestion)
          .map((s) => s.suggestion_id)
      );
      setVisibleSuggestionCount(DEFAULT_VISIBLE_SUGGESTIONS);
    } catch (e) {
      setError("Failed to load run details.");
    } finally {
      setLoading(false);
    }
  };

  const handleChangeDepartment = value => {
    setSelectedDepartment(value);
    if (value && includeRecruiterIds !== null) {
      setIncludeRecruiterIds(effectiveRecruiterIds.filter(id => String(recruiterById.get(id)?.department_id) === String(value)));
    }
  };

  const handleSelectAllFilteredEmployees = () => setIncludeRecruiterIds(selectableRecruiters.map((r) => Number(r.id)));
  const handleClearSelectedEmployees = () => setIncludeRecruiterIds([]);
  const handleSelectUnscheduledEmployees = () => setIncludeRecruiterIds(unscheduledRecruiters.map((r) => Number(r.id)));
  const handleSelectBelowTargetEmployees = () => setIncludeRecruiterIds(belowTargetRecruiters.map((r) => Number(r.id)));
  const handleSelectNonManagerEmployees = () =>
    setIncludeRecruiterIds(selectableRecruiters.filter(r => !r.is_manager).map(r => Number(r.id)));
  const handleRegenerateUsingNonManagers = () => {
    setIncludeManagers(false);
    setIncludeRecruiterIds(effectiveRecruiterIds.filter(id => !recruiterById.get(id)?.is_manager));
    setHideManagerSuggestions(true);
    setManagerOnlyBlockInfo(null);
    handleSuggest({ nonManagersOnly: true });
  };

  const suggestionsWithMeta = useMemo(() => {
    return suggestions.map((s) => {
      const dt = DateTime.fromISO(String(s?.date || ""));
      const weekKey = dt.isValid ? toWeekKey(dt) : "unknown";
      const dayKey = dt.isValid ? dt.toFormat("yyyy-MM-dd") : String(s?.date || "unknown");
      const employeeKey = String(s?.recruiter_id || "unknown");
      return {
        ...s,
        _weekKey: weekKey,
        _weekLabel: buildWeekLabel(weekKey),
        _dayKey: dayKey,
        _dayLabel: dt.isValid ? dt.toFormat("ccc, LLL d") : dayKey,
        _employeeKey: employeeKey,
      };
    });
  }, [suggestions]);

  const suggestionWeekOptions = useMemo(() => {
    const set = new Set(suggestionsWithMeta.map((s) => s._weekKey).filter(Boolean));
    return Array.from(set).sort();
  }, [suggestionsWithMeta]);

  const focusedWeekKey = useMemo(() => {
    if (weekFocus === "all") return "all";
    if (weekFocus === "current") return currentWeekKey || "all";
    return weekFocus;
  }, [weekFocus, currentWeekKey]);

  const filteredSuggestionRows = useMemo(() => {
    let list = suggestionsWithMeta;
    if (showSelectedOnly) {
      const selectedSet = new Set(selectedSuggestionIds);
      list = list.filter((s) => selectedSet.has(s.suggestion_id));
    }
    if (warningsOnly) {
      list = list.filter((s) => hasSuggestionWarnings(s));
    }
    if (suggestionEmployeeFilter) {
      list = list.filter((s) => String(s.recruiter_id) === String(suggestionEmployeeFilter));
    }
    if (hideManagerSuggestions) {
      list = list.filter((s) => !Boolean(recruiterById.get(Number(s.recruiter_id))?.is_manager));
    }
    if (groupMode === "week" && focusedWeekKey !== "all") {
      list = list.filter((s) => s._weekKey === focusedWeekKey);
    }
    return list;
  }, [
    suggestionsWithMeta,
    showSelectedOnly,
    selectedSuggestionIds,
    warningsOnly,
    suggestionEmployeeFilter,
    hideManagerSuggestions,
    groupMode,
    focusedWeekKey,
    recruiterById,
  ]);

  const visibleSuggestionRows = useMemo(
    () => filteredSuggestionRows.slice(0, visibleSuggestionCount),
    [filteredSuggestionRows, visibleSuggestionCount]
  );

  const groupedSuggestionBlocks = useMemo(() => {
    const buckets = new Map();
    visibleSuggestionRows.forEach((s) => {
      let key = s._weekKey;
      let label = s._weekLabel;
      if (groupMode === "day") {
        key = s._dayKey;
        label = s._dayLabel;
      } else if (groupMode === "employee") {
        key = s._employeeKey;
        label = recruiterNameById.get(Number(s.recruiter_id)) || `Employee #${s.recruiter_id}`;
      }
      if (!buckets.has(key)) buckets.set(key, { key, label, items: [] });
      buckets.get(key).items.push(s);
    });

    const out = Array.from(buckets.values());
    out.sort((a, b) => String(a.key).localeCompare(String(b.key)));
    return out;
  }, [visibleSuggestionRows, groupMode, recruiterNameById]);

  useEffect(() => {
    setExpandedGroups({});
  }, [groupMode, focusedWeekKey, suggestions]);

  const selectedSet = useMemo(() => new Set(selectedSuggestionIds), [selectedSuggestionIds]);
  const visibleSuggestionIds = useMemo(
    () => visibleSuggestionRows.filter(canApplySuggestion).map(s => s.suggestion_id),
    [visibleSuggestionRows]
  );
  const allVisibleRunsSelected =
    runs.length > 0 && runs.every((r) => selectedRunIds.includes(r.run_id));
  const someVisibleRunsSelected =
    runs.some((r) => selectedRunIds.includes(r.run_id)) && !allVisibleRunsSelected;
  const handleSelectAllVisibleSuggestions = () => {
    setSelectedSuggestionIds((prev) => {
      const merged = new Set(prev);
      visibleSuggestionIds.forEach((id) => merged.add(id));
      return Array.from(merged);
    });
  };
  const handleClearVisibleSuggestions = () => {
    const visible = new Set(visibleSuggestionIds);
    setSelectedSuggestionIds((prev) => prev.filter((id) => !visible.has(id)));
  };
  const handleToggleAllVisibleRuns = (checked) => {
    const visibleRunIds = runs.map((r) => r.run_id);
    setSelectedRunIds((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, ...visibleRunIds]));
      }
      const visible = new Set(visibleRunIds);
      return prev.filter((id) => !visible.has(id));
    });
  };

  const handleDeleteRun = async (runId) => {
    if (!window.confirm("Delete this run? This removes suggestion history only. Real shifts will not be deleted.")) {
      return;
    }
    setError("");
    try {
      await smartShifts.manager.deleteRun(runId);
      setSuccess("Run deleted.");
      if (runDetail?.run?.run_id === runId || latestRun?.run_id === runId) {
        setRunDetail(null);
        setLatestRun(null);
        setRunDemand(null);
        setSuggestWarning("");
        setSuggestions([]);
        setSelectedSuggestionIds([]);
      }
      await fetchRuns({ page: 1, limit: runsPageSize });
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to delete run.");
    }
  };

  const handleBulkDeleteRuns = async () => {
    if (!selectedRunIds.length) {
      setError("Select at least one run to delete.");
      return;
    }
    if (!window.confirm(`Delete ${selectedRunIds.length} run${selectedRunIds.length === 1 ? "" : "s"}? This removes suggestion history only. Real shifts will not be deleted.`)) {
      return;
    }

    setLoading(true);
    setError("");
    try {
      await Promise.all(selectedRunIds.map((runId) => smartShifts.manager.deleteRun(runId)));
      setSelectedRunIds([]);
      if (runDetail?.run?.run_id && selectedRunIds.includes(runDetail.run.run_id)) {
        setRunDetail(null);
      }
      if (latestRun?.run_id && selectedRunIds.includes(latestRun.run_id)) {
        setLatestRun(null);
        setRunDemand(null);
        setSuggestWarning("");
        setSuggestions([]);
        setSelectedSuggestionIds([]);
      }
      setSuccess(`Deleted ${selectedRunIds.length} run${selectedRunIds.length === 1 ? "" : "s"}.`);
      await fetchRuns({ page: runsPage, limit: runsPageSize });
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to delete selected runs.");
    } finally {
      setLoading(false);
    }
  };

  const reportRecruiterOptions = useMemo(() => {
    const base = reportDepartmentId
      ? recruiters.filter((r) => String(r.department_id || "") === String(reportDepartmentId))
      : recruiters;
    return base;
  }, [recruiters, reportDepartmentId]);

  const loadAvailabilityReport = async (opts = {}) => {
    const departmentId = opts.departmentId ?? reportDepartmentId;
    const employeeIds = opts.employeeIds ?? reportEmployeeIds;
    const recruiterOptions = departmentId
      ? recruiters.filter((r) => String(r.department_id || "") === String(departmentId))
      : recruiters;
    setReportLoading(true);
    setReportError("");
    try {
      const recruiterIds = employeeIds.length
        ? normalizeIdList(employeeIds)
        : recruiterOptions.map((r) => Number(r.id));
      const payload = {
        range,
        recruiter_ids: recruiterIds,
        coverage,
      };
      if (departmentId) payload.department_id = Number(departmentId);
      const { data } = await smartShifts.manager.availabilityReport(payload);
      setReportData(data || null);
      const firstId = data?.items?.[0]?.recruiter_id;
      setReportRecruiterId(firstId ? String(firstId) : "");
    } catch (e) {
      setReportError(e?.response?.data?.error || "Failed to load availability report.");
    } finally {
      setReportLoading(false);
    }
  };

  const openAvailabilityReport = async () => {
    setReportOpen(true);
    const nextDept = selectedDepartment ? String(selectedDepartment) : "";
    const nextEmp = effectiveRecruiterIds;
    setReportDepartmentId(nextDept);
    setReportEmployeeIds(nextEmp);
    loadAvailabilityReport({ departmentId: nextDept, employeeIds: nextEmp });
    loadAvailabilityOverrides({ departmentId: nextDept, employeeIds: nextEmp });
  };

  const loadAvailabilityOverrides = async (opts = {}) => {
    const departmentId = opts.departmentId ?? reportDepartmentId;
    const employeeIds = opts.employeeIds ?? reportEmployeeIds;
    setReportOverrideLoading(true);
    try {
      const params = {};
      if (departmentId) params.department_id = departmentId;
      if (Array.isArray(employeeIds) && employeeIds.length) {
        params.recruiter_ids = employeeIds.join(",");
      }
      const { data } = await smartShifts.manager.getEmployeeOverrides(params);
      const map = {};
      (data?.items || []).forEach((item) => {
        map[Number(item.recruiter_id)] = Boolean(item.availability_override);
      });
      setReportOverrideByRecruiter(map);
    } catch (e) {
      setReportError((prev) => prev || e?.response?.data?.error || "Failed to load availability access overrides.");
      setReportOverrideByRecruiter({});
    } finally {
      setReportOverrideLoading(false);
    }
  };

  const applyAvailabilityOverride = async (enabled) => {
    const targetIds = reportEmployeeIds.length
      ? normalizeIdList(reportEmployeeIds)
      : reportRecruiterOptions.map((r) => Number(r.id));
    if (!targetIds.length) {
      setReportError("Select at least one employee or department with employees.");
      return;
    }
    setReportOverrideLoading(true);
    setReportError("");
    try {
      await smartShifts.manager.putEmployeeOverrides({
        recruiter_ids: targetIds,
        availability_override: Boolean(enabled),
      });
      setSuccess(
        enabled
          ? `Granted availability access override to ${targetIds.length} employee(s).`
          : `Removed availability access override from ${targetIds.length} employee(s).`
      );
      await Promise.all([
        loadAvailabilityReport(),
        loadAvailabilityOverrides(),
        loadManagerPolicy(),
      ]);
    } catch (e) {
      setReportError(e?.response?.data?.error || "Failed to update employee availability overrides.");
    } finally {
      setReportOverrideLoading(false);
    }
  };

  const handleToggleEmployeeAvailability = async (nextValue) => {
    setPolicyLoading(true);
    setError("");
    try {
      const { data } = await smartShifts.manager.putPolicy({
        hide_employee_availability_tab: Boolean(nextValue),
      });
      setHideEmployeeAvailabilityTab(Boolean(data?.hide_employee_availability_tab));
      setSuccess(
        nextValue
          ? "Employee Shift Availability tab is now hidden."
          : "Employee Shift Availability tab is now visible."
      );
    } catch (e) {
      setError(e?.response?.data?.error || "Failed to update Smart Shift policy.");
    } finally {
      setPolicyLoading(false);
    }
  };

  const reportItems = useMemo(() => (Array.isArray(reportData?.items) ? reportData.items : []), [reportData]);
  const selectedReportItem = useMemo(
    () => reportItems.find((i) => String(i.recruiter_id) === String(reportRecruiterId)) || reportItems[0] || null,
    [reportItems, reportRecruiterId]
  );
  const reportRangeLabel = useMemo(() => {
    const start = reportData?.summary?.range_start || range?.start_date;
    const end = reportData?.summary?.range_end || range?.end_date;
    const tz = reportData?.summary?.timezone || range?.timezone || autoTimezone;
    if (!start || !end) return `Timezone: ${tz}`;
    return `Range: ${start} to ${end} (${tz})`;
  }, [reportData, range, autoTimezone]);

  const selectedSuggestions = suggestions.filter(s => canApplySuggestion(s) && selectedSet.has(s.suggestion_id));
  const viewingWeek = groupMode === "week" && focusedWeekKey !== "all";
  const weekSuggestions = viewingWeek ? suggestionsWithMeta.filter(s => s._weekKey === focusedWeekKey) : [];
  const weekCount = weekSuggestions.length;
  const committed = latestRun?.applied_count ?? suggestions.filter(s => s.status === "applied").length;
  const missing = runDemand ? Math.max(0, runDemand.requestedSeats - (latestRun?.suggested_count ?? suggestions.length)) : null;

  const scheduledCount = scheduledRecruiterIds.size;
  const unscheduledCount = unscheduledRecruiters.length;
  const planningRangeDays = useMemo(
    () => rangeSpanDays(range.start_date, range.end_date),
    [range.start_date, range.end_date]
  );
  const isLongPlanningRange = Number(planningRangeDays || 0) > 31;
  const plannerDemandSummary = useMemo(() => {
    const start = DateTime.fromISO(range.start_date || "").startOf("day");
    const end = DateTime.fromISO(range.end_date || "").startOf("day");
    const summary = { matchingSlots: 0, requestedSeats: 0, maxHeadcount: 0, rows: [] };
    if (!start.isValid || !end.isValid || end < start || planningRangeDays > MAX_SUGGEST_RANGE_DAYS) return summary;
    const dayCounts = Array(7).fill(0);
    for (let day = start; day <= end; day = day.plus({ days: 1 })) {
      dayCounts[toPlannerWeekday(day)] += 1;
    }
    for (const row of coverage) {
      const headcount = Math.max(0, Number(row.headcount) || 0);
      const matchingDays = row.start_time && row.end_time && headcount > 0
        ? row.days_of_week.reduce((count, day) => count + dayCounts[day], 0) : 0;
      const requestedSeats = matchingDays * headcount;
      summary.rows.push({ matchingDays, requestedSeats });
      summary.matchingSlots += matchingDays;
      summary.requestedSeats += requestedSeats;
      if (matchingDays) summary.maxHeadcount = Math.max(summary.maxHeadcount, headcount);
    }
    return summary;
  }, [coverage, range.end_date, range.start_date, planningRangeDays]);
  const shellCardSx = {
    p: { xs: 1.25, md: 2 },
    minWidth: 0,
    borderRadius: 1,
  };

  const subCardSx = {
    p: { xs: 1, md: 1.5 },
    minWidth: 0,
    borderRadius: 1,
    border: "1px solid",
    borderColor: "divider",
    boxShadow: "none",
    backgroundColor: "background.paper",
  };

  const subCardTitleSx = {
    fontSize: "1.05rem",
    fontWeight: 700,
    mb: 0.5,
  };

  const advancedSummary = [
    range.timezone || autoTimezone,
    `Target: ${targetShiftsPerWeek} shifts/week`,
    includeManagers ? "Managers included" : "Managers excluded",
    hideEmployeeAvailabilityTab ? "Employee availability tab hidden" : null,
  ].filter(Boolean).join(" · ");

  return (
    <Stack spacing={2} sx={{ mb: 2, overflowWrap: "anywhere", "& .MuiChip-root": { maxWidth: "100%" } }}>
      <Paper sx={shellCardSx} variant="outlined">
        <Stack direction={{ xs: "column", lg: "row" }} justifyContent="space-between"
          alignItems={{ xs: "stretch", lg: "center" }} sx={{ gap: 1 }}>
          <Box>
            <Typography variant="h5" fontWeight={800}>Smart Shift</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Plan coverage, review suggested shifts and apply only the ones you select.
            </Typography>
          </Box>
          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap alignItems="center">
            <Button variant="outlined" size="small" onClick={() => setSmartShiftAuditOpen(true)}>
              Admin activity
            </Button>
            <Button variant="outlined" size="small" onClick={() => setGuideOpen(true)}>
              Smart Shift Guide
            </Button>
            <Button variant="outlined" size="small" onClick={openAvailabilityReport}>
              Availability Report
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {policyError && <Alert severity="warning" action={<Button onClick={loadManagerPolicy}>Retry</Button>}>Employee availability settings could not be loaded.</Alert>}
      {error ? <Alert severity="error">{error}</Alert> : null}
      {success ? <Alert severity="success">{success}</Alert> : null}
      {availabilitySkips.length > 0 && (
        <Box component="details" sx={{ px: 2, py: 1, bgcolor: "background.paper", borderRadius: 1 }}>
          <summary>Review skipped availability</summary>
          <Box sx={{ maxHeight: 240, overflowY: "auto" }}>
            {availabilitySkips.map(item => (
              <Typography key={`${item.recruiter_id}-${item.day_of_week}`} variant="body2">
                {recruiterNameById.get(item.recruiter_id)} · {DOW[item.day_of_week].label} · {{
                  duplicate: "Already on file", existing: "Existing availability preserved",
                  conflict: "Overlapping hours", review_changed: "Review changed",
                }[item.reason]}
              </Typography>
            ))}
          </Box>
        </Box>
      )}
      {setupOpen && <TeamAvailabilitySetup employees={selectableRecruiters} selected={effectiveRecruiterIds}
        availability={availability} timezone={range.timezone || autoTimezone} saving={loading} confirmed={confirmedRules}
        onConfirm={handleCreateAvailability} onClose={() => setSetupOpen(false)} />}
      {managerOnlyBlockInfo && !includeManagers ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={handleRegenerateUsingNonManagers}>
              Regenerate non-managers only
            </Button>
          }
        >
          The selection includes {managerOnlyBlockInfo.managerNames}. Enable manager inclusion or remove those suggestions before applying.
        </Alert>
      ) : null}

      <Paper sx={shellCardSx} variant="outlined">
        <Typography component="h2" variant="h6" fontWeight={800} sx={{ mb: 1.25 }}>Planning &amp; Employees</Typography>
        {isLongPlanningRange ? (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            Long planning ranges generate preview-limited suggestions. For faster and more targeted runs, start with about one month or one department at a time, then expand.
          </Alert>
        ) : null}

        <Stack spacing={2}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
              gap: 2,
              alignItems: "start",
            }}
          >
          <Paper
            variant="outlined"
            sx={{
              ...subCardSx,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Stack sx={{ minHeight: "100%" }} spacing={1.5}>
            <Typography sx={subCardTitleSx}>Planning Period</Typography>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.25}
              flexWrap="wrap"
              useFlexGap
              sx={{ alignContent: "flex-start" }}
            >
              <ThemedDateField
                fullWidth
                label="Start date"
                value={range.start_date}
                onChange={(e) => setRange((p) => ({ ...p, start_date: e.target.value }))}
                sx={{ width: { xs: "100%", md: "auto" } }}
              />
              <ThemedDateField
                fullWidth
                label="End date"
                value={range.end_date}
                onChange={(e) => setRange((p) => ({ ...p, end_date: e.target.value }))}
                sx={{ width: { xs: "100%", md: "auto" } }}
              />
              {showAdvanced ? (
                <TextField
                  fullWidth
                  label="Timezone"
                  value={range.timezone}
                  onChange={(e) => setRange((p) => ({ ...p, timezone: e.target.value }))}
                  placeholder={autoTimezone}
                  sx={{ width: { xs: "100%", md: "auto" } }}
                />
              ) : null}
            </Stack>

            <Typography variant="body2" aria-live="polite">
              {planningRangeDays > 0 ? `Planning period: ${planningRangeDays} ${planningRangeDays === 1 ? "day" : "days"}` : "Choose valid start and end dates."}
            </Typography>
            <Stack direction="row" gap={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" color="text.secondary">Set end date from start</Typography>
              {[1, 4, 12, MAX_SUGGEST_RANGE_WEEKS].map(weeks => (
                <Button key={weeks} size="small" disabled={!range.start_date} onClick={() => applyRangeByWeeks(weeks)}>
                  {weeks}w
                </Button>
              ))}
            </Stack>
            </Stack>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              ...subCardSx,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Stack sx={{ minHeight: "100%" }} spacing={1.35}>
            <Typography sx={subCardTitleSx}>Choose your team</Typography>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.25}
              flexWrap="wrap"
              useFlexGap
              sx={{ alignContent: "flex-start" }}
            >
              <FormControl sx={{ minWidth: { xs: "100%", md: 220 }, width: { xs: "100%", md: "auto" } }}>
                <InputLabel>Department filter</InputLabel>
                <Select
                  label="Department filter"
                  value={selectedDepartment}
                  onChange={(e) => handleChangeDepartment(e.target.value)}
                >
                  <MenuItem value=""><em>All departments</em></MenuItem>
                  {departments.map((dept) => (
                    <MenuItem key={dept.id} value={dept.id}>{dept.name || `Department #${dept.id}`}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl sx={{ minWidth: { xs: "100%", md: 260 }, width: { xs: "100%", md: "auto" }, flex: 1 }}>
                <InputLabel>Employees</InputLabel>
                <Select
                  multiple
                  label="Employees"
                  value={effectiveRecruiterIds}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.includes(ALL_EMPLOYEES_VALUE)) {
                      setIncludeRecruiterIds(selectableRecruiters.map((r) => Number(r.id)));
                      return;
                    }
                    setIncludeRecruiterIds(normalizeIdList(value));
                  }}
                  renderValue={(selected) =>
                    allFilteredSelected
                      ? `All visible employees (${selectableRecruiters.length})`
                      : `${effectiveRecruiterIds.length} selected: ${effectiveRecruiterIds
                          .slice(0, 3)
                          .map((id) => recruiterNameById.get(Number(id)) || `#${id}`)
                          .join(", ")}${effectiveRecruiterIds.length > 3 ? ", ..." : ""}`
                  }
                >
                  <MenuItem value={ALL_EMPLOYEES_VALUE}>
                    <Checkbox checked={allFilteredSelected} />
                    <Typography variant="body2"><em>All employees in current view</em></Typography>
                  </MenuItem>
                  {selectableRecruiters.map((r) => (
                    <MenuItem key={r.id} value={Number(r.id)}>
                      <Checkbox checked={effectiveRecruiterIds.includes(Number(r.id))} />
                      <Stack direction="column" spacing={0.15}>
                        <Typography variant="body2">
                          {r.name || `${r.first_name || ""} ${r.last_name || ""}`.trim() || `#${r.id}`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {availabilityLabel(r.id)}
                        </Typography>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

              <FormControlLabel
                sx={{ ml: { xs: 0, md: 0.5 } }}
                control={
                  <Switch
                    checked={onlyWithAvailability}
                    onChange={(e) => setOnlyWithAvailability(e.target.checked)}
                  />
                }
                label="Apply only employees with submitted availability"
              />
            <Stack direction="row" spacing={0.9} sx={{ mt: 0.15 }} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" size="small" onClick={handleSelectAllFilteredEmployees}>
                Select all in {selectedDepartment ? "department" : "list"}
              </Button>
              <Button variant="text" size="small" onClick={handleClearSelectedEmployees}>Clear selection</Button>
              <Button variant="outlined" size="small"
                onClick={() => setSetupOpen(true)} disabled={loading || !availability || !effectiveRecruiterIds.length}>
                Set Team Availability
              </Button>
            </Stack>

            <Stack direction="row" spacing={0.85} sx={{ mt: 0.15 }} flexWrap="wrap" useFlexGap>
              <Chip label={`Selected: ${effectiveRecruiterIds.length}`} variant="outlined" />
              <Chip label={`Eligible: ${checkingAvailability ? "Unknown" : effectiveSuggestRecruiterIds.length}`} color="primary" />
              <Chip label={`Excluded: ${checkingAvailability ? "Unknown" : excluded}`} variant="outlined" />
              {readyCount !== null && <Chip label={`Availability on file: ${readyCount} of ${effectiveRecruiterIds.length}`} variant="outlined" />}
              <Button size="small" variant="outlined" sx={{ width: { xs: "100%", sm: "auto" } }} onClick={() => setShowUnscheduled((v) => !v)}>
                {showUnscheduled ? "Hide unscheduled" : "View unscheduled"}
              </Button>
            </Stack>

            <Typography variant="body2" color="text.secondary">
              Eligible employees pass the current filters. Even with the filter off, each shift requires matching availability.
              {!includeManagers && filteredRecruiters.some(r => r.is_manager) && " Managers are excluded."}
            </Typography>
            {availabilityLoading ? <Typography role="status">Checking employee availability…</Typography> :
              !availability ? (
                <Alert severity="warning" sx={{ flexWrap: "wrap" }} action={<Button onClick={loadAvailabilityPresence}>Retry availability</Button>}>
                  Availability could not be verified. {onlyWithAvailability && "Retry before generating suggestions."}
                </Alert>
              ) : excluded > 0 ? (
                <Alert severity="info">
                  {excluded} selected {excluded === 1 ? "employee has" : "employees have"} no active rule or available exception in this period.
                  {effectiveSuggestRecruiterIds.length === 0 && " Review availability or set team availability before generating suggestions."}
                </Alert>
              ) : null}
            {!effectiveRecruiterIds.length && <Alert severity="info">Select employees in this department to generate suggestions.</Alert>}
            <Collapse in={showUnscheduled}>
              <Paper sx={{ p: 1.25, mt: 1.1, borderRadius: 1 }} variant="outlined">
                {availabilityLoading ? (
                  <Typography variant="body2" color="text.secondary">Loading availability status...</Typography>
                ) : unscheduledRecruiters.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">All filtered employees have at least one shift in this range.</Typography>
                ) : (
                  <Stack spacing={0.75}>
                    {unscheduledRecruiters.map((r) => (
                      <Stack key={r.id} direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                        <Typography variant="body2">
                          {r.name || `${r.first_name || ""} ${r.last_name || ""}`.trim() || `#${r.id}`}
                        </Typography>
                        <Chip
                          size="small"
                          color={availability?.submitted.has(Number(r.id)) ? "success" : "default"}
                          label={availabilityLabel(r.id)}
                        />
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Paper>
            </Collapse>
            </Stack>
          </Paper>
          </Box>

          <Accordion disableGutters expanded={showAdvanced} onChange={(_, open) => setShowAdvanced(open)}
            sx={{ boxShadow: "none", border: "1px solid", borderColor: "divider" }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box>
                <Typography fontWeight={700}>Advanced settings</Typography>
                <Typography variant="body2" color="text.secondary">{advancedSummary}</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
              <TextField
                size="small"
                type="number"
                label="Target shifts/week"
                value={targetShiftsPerWeek}
                onChange={(e) => setTargetShiftsPerWeek(Math.max(1, Number(e.target.value) || 1))}
                sx={{ width: { xs: "100%", md: 170 } }}
              />
              <FormControlLabel
                sx={{ ml: { xs: 0, md: 0.5 } }}
                control={
                  <Switch
                    checked={includeManagers}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIncludeManagers(checked);
                      if (!checked && includeRecruiterIds !== null) {
                        setIncludeRecruiterIds(effectiveRecruiterIds.filter(id => !recruiterById.get(id)?.is_manager));
                      }
                    }}
                  />
                }
                label="Include managers in candidate pool"
              />
            <FormControlLabel
              sx={{ ml: 0 }}
              control={
                <Switch
                  size="small"
                  checked={hideEmployeeAvailabilityTab}
                  onChange={(e) => handleToggleEmployeeAvailability(e.target.checked)}
                  disabled={policyLoading || policyError}
                />
              }
              label="Hide employee availability tab"
            />
              <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap sx={{ width: "100%" }}>
                <Button variant="outlined" size="small" onClick={handleSelectNonManagerEmployees}>Select non-managers only</Button>
                <Button variant="outlined" size="small" onClick={handleSelectUnscheduledEmployees}>Select unscheduled</Button>
                <Button variant="outlined" size="small" onClick={handleSelectBelowTargetEmployees}>Select below target</Button>
              </Stack>
              <Chip label={`Employees in department: ${filteredRecruiters.length}`} variant="outlined" />
              <Chip
                label={`In scope: ${selectableRecruiters.length}`}
                color={includeManagers ? "secondary" : "primary"}
                variant="outlined"
              />
              <Chip
                label={`Has shifts in range: ${scheduledCount}`}
                color={scheduledCount > 0 ? "success" : "default"}
                variant={scheduledCount > 0 ? "filled" : "outlined"}
              />
              <Chip
                label={`Fully scheduled: ${fullScheduledCount}`}
                color={fullScheduledCount > 0 ? "success" : "default"}
                variant={fullScheduledCount > 0 ? "filled" : "outlined"}
              />
              <Chip
                label={`Partial: ${partialScheduledCount}`}
                color={partialScheduledCount > 0 ? "warning" : "default"}
                variant={partialScheduledCount > 0 ? "filled" : "outlined"}
              />
              <Chip
                label={`Below target this range: ${belowTargetRecruiters.length}`}
                color={belowTargetRecruiters.length > 0 ? "warning" : "default"}
                variant={belowTargetRecruiters.length > 0 ? "filled" : "outlined"}
              />
              <Chip
                label={`Unscheduled: ${unscheduledCount}`}
                color={unscheduledCount > 0 ? "warning" : "default"}
                variant={unscheduledCount > 0 ? "filled" : "outlined"}
              />
              </Stack>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={shellCardSx}>
        <Stack spacing={1.5}>
          <Box sx={{ minWidth: 0 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", md: "center" }}
              spacing={1}
              sx={{ mb: 1.5 }}
            >
              <Box>
                <Typography ref={coverageRef} tabIndex={-1} component="h2" variant="h6" fontWeight={800}>Coverage Requirements</Typography>
                <Typography variant="body2" color="text.secondary">
                  Headcount is the number of people needed per shift. Smart Shift checks hours, leave and existing shifts.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ width: { xs: "100%", md: "auto" } }}>
                <Button variant="outlined" sx={{ width: { xs: "100%", sm: "auto" } }} onClick={applyCoveragePreset}>Load sample coverage</Button>
                <Button
                  variant="outlined"
                  sx={{ width: { xs: "100%", sm: "auto" } }}
                  onClick={() =>
                    setCoverage((prev) => [...prev, { ...DEFAULT_COVERAGE, timezone: range.timezone || autoTimezone }])
                  }
                >
                  Add coverage row
                </Button>
              </Stack>
            </Stack>

            <Stack spacing={1.1}>
          {coverage.map((c, idx) => (
            <Paper
              key={`cov-${idx}`}
              sx={{
                p: 1.35,
                borderRadius: 1.25,
                border: "1px solid",
                borderColor: "divider",
                backgroundColor: "background.paper",
                boxShadow: "0 2px 10px rgba(15,23,42,0.03)",
              }}
              variant="outlined"
            >
              {(() => {
                const coverageKey = toCoverageRowKey(c, idx);
                const uniqueKey = !coverage.some((row, i) => i !== idx && toCoverageRowKey(row, i) === coverageKey);
                const coverageSummary = runDemand?.rows === coverage && runDemand.range === range && uniqueKey
                  ? runDemand.details[idx] : null;
                const generatedSeats = suggestions.filter(item => item.coverage_id === coverageKey).length;
                const missingSeats = Math.max(0, (coverageSummary?.requestedSeats || 0) - generatedSeats);
                return (
              <Stack spacing={1}>
                {showAdvanced && <Stack direction={{ xs: "column", lg: "row" }} spacing={1.25}>
                  <Stack direction="row" spacing={0.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                    <TextField
                      size="small"
                      label="Coverage label"
                      value={c.coverage_id}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, coverage_id: e.target.value } : it)))
                      }
                    />
                    <Tooltip title="Internal name for this coverage row, such as Front Desk Day Shift.">
                      <IconButton size="small" sx={{ mt: 0.25 }}>
                        <HelpOutlineIcon fontSize="inherit" />
                      </IconButton>
                    </Tooltip>
                  </Stack>

                  <Stack direction="row" spacing={0.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                    <TextField
                      size="small"
                      label="Role (optional)"
                      value={c.role_key}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, role_key: e.target.value } : it)))
                      }
                    />
                    <Tooltip title="Optional tag for matching staff role, like cashier or frontdesk.">
                      <IconButton size="small" sx={{ mt: 0.25 }}>
                        <HelpOutlineIcon fontSize="inherit" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>}

                <Stack
                  direction={{ xs: "column", xl: "row" }}
                  spacing={1.25}
                  justifyContent="space-between"
                  alignItems={{ xl: "flex-start" }}
                >
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={1.25}
                    sx={{ flex: 1, minWidth: 0 }}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <Stack direction="row" spacing={0.25} alignItems="center" sx={{ minWidth: 0 }}>
                    <FormControl size="small" sx={{ minWidth: { xs: 0, md: 240 }, width: { xs: "100%", md: "auto" }, flex: { xs: 1, md: "none" } }}>
                        <InputLabel>Days of week</InputLabel>
                        <Select
                          multiple
                          label="Days of week"
                          value={c.days_of_week}
                          onChange={(e) =>
                            setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, days_of_week: e.target.value } : it)))
                          }
                          renderValue={(selected) =>
                            selected
                              .map((d) => DOW.find((x) => x.value === d)?.label || d)
                              .join(", ")
                          }
                        >
                          {DOW.map((d) => (
                            <MenuItem key={d.value} value={d.value}>{d.label}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      <Tooltip title="Which weekdays this coverage row should repeat on inside the selected date range.">
                        <IconButton size="small" sx={{ mt: 0.25 }}>
                          <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </Stack>

                  </Stack>

                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={1.25}
                    alignItems={{ xl: "flex-start" }}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <ThemedTimeField
                      size="small"
                      label="Start"
                      value={c.start_time}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, start_time: e.target.value } : it)))
                      }
                    />
                    <ThemedTimeField
                      size="small"
                      label="End"
                      value={c.end_time}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, end_time: e.target.value } : it)))
                      }
                    />
                    <Stack direction="row" spacing={0.25} alignItems="center" sx={{ width: { xs: "100%", md: 140 } }}>
                      <TextField
                        size="small"
                        label="Headcount"
                        type="number"
                        value={c.headcount}
                        onChange={(e) =>
                          setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, headcount: e.target.value } : it)))
                        }
                        sx={{ width: { xs: "100%", md: 110 } }}
                      />
                      <Tooltip title="How many employees are needed for this shift window.">
                        <IconButton size="small" sx={{ mt: 0.25 }}>
                          <HelpOutlineIcon fontSize="inherit" />
                        </IconButton>
                      </Tooltip>
                    </Stack>

                    <Button
                      color="error"
                      disabled={coverage.length <= 1}
                      sx={{ alignSelf: { xs: "flex-start", md: "center" } }}
                      onClick={() => setCoverage((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      Remove
                    </Button>
                  </Stack>
                </Stack>

                {coverageSummary ? (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    <Chip size="small" variant="outlined" label={`Matching days: ${coverageSummary.matchingDays}`} />
                    <Chip size="small" variant="outlined" label={`Requested seats: ${coverageSummary.requestedSeats}`} />
                    <Chip size="small" color="success" variant={generatedSeats > 0 ? "filled" : "outlined"} label={`Generated: ${generatedSeats}`} />
                    <Chip
                      size="small"
                      color={missingSeats > 0 ? "warning" : "default"}
                      variant={missingSeats > 0 ? "filled" : "outlined"}
                      label={`Missing seats: ${missingSeats}`}
                    />
                  </Stack>
                ) : null}

                <Typography component="div" variant="body2" color="text.secondary">
                  {c.coverage_id && `${c.coverage_id} · `}{c.role_key && `Role: ${c.role_key} · `}
                  {c.break_minutes || 30} min {c.break_paid ? "paid" : "unpaid"} break · {c.break_strategy.replace(/_/g, " ")}
                  {c.location_id && ` · ${departments.find(d => String(d.id) === String(c.location_id))?.name || "Department selected"}`}
                  {c.timezone && ` · ${c.timezone}`}
                  <Button size="small" onClick={() => setShowAdvanced(!showAdvanced)} aria-expanded={showAdvanced}>
                    {showAdvanced ? "Hide" : "Edit"} advanced settings
                  </Button>
                </Typography>
                {showAdvanced ? (
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1.25} flexWrap="wrap" useFlexGap>
                    <FormControl size="small" sx={{ minWidth: { xs: "100%", md: 160 }, width: { xs: "100%", md: "auto" } }}>
                      <InputLabel>Break strategy</InputLabel>
                      <Select
                        label="Break strategy"
                        value={c.break_strategy}
                        onChange={(e) =>
                          setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, break_strategy: e.target.value } : it)))
                        }
                      >
                        <MenuItem value="fixed_time">Fixed time</MenuItem>
                        <MenuItem value="window">Window</MenuItem>
                        <MenuItem value="manual">Manual</MenuItem>
                        <MenuItem value="auto_stagger">Auto stagger</MenuItem>
                      </Select>
                    </FormControl>

                    <TextField
                      size="small"
                      label="Break min"
                      type="number"
                      value={c.break_minutes}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, break_minutes: e.target.value } : it)))
                      }
                      sx={{ width: { xs: "100%", md: 120 } }}
                    />

                    <Box sx={{ display: "flex", alignItems: "center" }}>
                      <Checkbox
                        checked={Boolean(c.break_paid)}
                        onChange={(e) =>
                          setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, break_paid: e.target.checked } : it)))
                        }
                      />
                      <Typography variant="body2">Paid break</Typography>
                    </Box>

                    <TextField
                      select
                      size="small"
                      label="Target department"
                      value={c.location_id}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, location_id: e.target.value } : it)))
                      }
                    >
                      <MenuItem value=""><em>Any department</em></MenuItem>
                      {departments.map((dept) => (
                        <MenuItem key={dept.id} value={dept.id}>{dept.name || `Department #${dept.id}`}</MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      size="small"
                      label="Coverage timezone"
                      value={c.timezone}
                      onChange={(e) =>
                        setCoverage((prev) => prev.map((it, i) => (i === idx ? { ...it, timezone: e.target.value } : it)))
                      }
                      placeholder={range.timezone || autoTimezone}
                    />
                  </Stack>
                ) : null}
              </Stack>
                );
              })()}
            </Paper>
          ))}
            </Stack>
          </Box>

          <Paper
            variant="outlined"
            sx={{
              ...subCardSx,
              py: 1.1,
              px: 1.5,
              backgroundColor: "background.paper",
            }}
          >
            <Stack
              direction={{ xs: "column", lg: "row" }}
              spacing={1}
              justifyContent="space-between"
              alignItems={{ xs: "stretch", lg: "center" }}
            >
              <Typography fontWeight={700}>
                {planningRangeDays > MAX_SUGGEST_RANGE_DAYS ? "Choose a shorter planning period." :
                  `${plannerDemandSummary.requestedSeats} seats requested across ${plannerDemandSummary.matchingSlots} shift windows`}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ width: { xs: "100%", lg: "auto" } }}>
                <Button
                  variant="outlined"
                  color="secondary"
                  sx={{ width: { xs: "100%", sm: "auto" } }}
                  onClick={() => handleSuggest({ onlyBelowTarget: true })}
                  disabled={loading || gapIds.length === 0}
                >
                  Fill Gaps
                </Button>
                <Button variant="contained" sx={{ width: { xs: "100%", sm: "auto" } }} onClick={() => handleSuggest()} disabled={loading || !effectiveSuggestRecruiterIds.length}>
                  Generate Suggestions
                </Button>
              </Stack>
            </Stack>
          </Paper>
        </Stack>
      </Paper>

      <Paper sx={shellCardSx} variant="outlined">
        <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          <Typography component="h2" variant="h6" fontWeight={800} ref={reviewRef} tabIndex={-1}>Review &amp; Apply</Typography>
                <Button
                  variant="contained"
                  color="success"
                  sx={{ width: { xs: "100%", sm: "auto" } }}
                  onClick={handleApply}
                  disabled={loading || !latestRun?.run_id || !selectedSuggestions.length}
                >
                  Apply Selected
                </Button>
        </Stack>
        {latestRun && (
          <Stack spacing={1.25} sx={{ mb: 2 }}>
            {latestRun.range && <Typography variant="body2" color="text.secondary">
              Plan: {latestRun.range.start_date} – {latestRun.range.end_date} · {latestRun.range.timezone}
            </Typography>}
            <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap>
              <Chip variant="outlined" label={`Requested: ${runDemand?.requestedSeats ?? "Unavailable"}`} />
              <Chip variant="outlined" label={`Generated for period: ${latestRun.suggested_count ?? suggestions.length}`} />
              {viewingWeek && <Chip variant="outlined" label={`This week: ${weekCount}`} />}
              <Chip color="primary" label={`Selected: ${selectedSuggestions.length}`} />
              <Chip color={missing > 0 ? "warning" : "default"} label={`Missing coverage: ${missing ?? "Unavailable"}`} />
              <Chip variant="outlined" label={`Already applied: ${committed}`} />
            </Stack>
            {weekCount > 0 && (
              <Box aria-label="Suggestions by day" role="group" sx={{
                display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))", lg: "repeat(7, minmax(0, 1fr))" }, gap: 0.75,
              }}>
                {teamDates(weekSuggestions[0]._dayKey, true).map(day => (
                  <Box key={day} sx={{ p: 1, borderRadius: 1, bgcolor: "action.hover" }}>
                    <Typography variant="body2" color="text.secondary">{displayDate(day)}</Typography>
                    <Typography fontWeight={700}>{weekSuggestions.filter(row => row._dayKey === day).length}</Typography>
                  </Box>
                ))}
              </Box>
            )}
            {selectedSuggestions.length > 0 && <Typography variant="body2" color="text.secondary">
              Apply Selected includes selections across all weeks, even those hidden by filters.
            </Typography>}
          </Stack>
        )}
        {suggestWarning && (
        <Alert severity="warning" sx={{ mb: 1.5, whiteSpace: "pre-line", "& .MuiAlert-message": { minWidth: 0 } }}>
          {suggestWarning}
          {latestRun && !suggestions.length && (
            <Stack direction="row" gap={1} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
              <Button onClick={openAvailabilityReport}>Review Availability</Button>
              <Button disabled={loading || !availability || !effectiveRecruiterIds.length} onClick={() => setSetupOpen(true)}>Set Team Availability</Button>
              <Button onClick={() => coverageRef.current?.focus()}>Adjust Coverage</Button>
            </Stack>
          )}
        </Alert>
      )}
        {suggestions.length > 0 && <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ mb: 1.25 }} flexWrap="wrap" useFlexGap>
          <FormControl size="small" sx={{ minWidth: 170 }}>
            <InputLabel>Group by</InputLabel>
            <Select label="Group by" value={groupMode} onChange={(e) => setGroupMode(e.target.value)}>
              <MenuItem value="week">Week</MenuItem>
              <MenuItem value="day">Day</MenuItem>
              <MenuItem value="employee">Employee</MenuItem>
            </Select>
          </FormControl>

          {groupMode === "week" ? (
            <FormControl size="small" sx={{ minWidth: 190 }}>
              <InputLabel>Week focus</InputLabel>
              <Select label="Week focus" value={weekFocus} onChange={(e) => setWeekFocus(e.target.value)}>
                <MenuItem value="current">Current viewed week</MenuItem>
                <MenuItem value="all">All weeks</MenuItem>
                {suggestionWeekOptions.map((wk) => (
                  <MenuItem key={wk} value={wk}>{buildWeekLabel(wk)}</MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : null}

          <FormControl size="small" sx={{ minWidth: 230 }}>
            <InputLabel>Employee filter</InputLabel>
            <Select
              label="Employee filter"
              value={suggestionEmployeeFilter}
              onChange={(e) => setSuggestionEmployeeFilter(e.target.value)}
            >
              <MenuItem value="">All employees</MenuItem>
              {filteredRecruiters.map((r) => (
                <MenuItem key={r.id} value={String(r.id)}>
                  {r.name || `${r.first_name || ""} ${r.last_name || ""}`.trim() || `#${r.id}`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControlLabel
            control={<Switch checked={showSelectedOnly} onChange={(e) => setShowSelectedOnly(e.target.checked)} />}
            label="Show selected only"
          />
          <FormControlLabel
            control={<Switch checked={warningsOnly} onChange={(e) => setWarningsOnly(e.target.checked)} />}
            label="Warnings only"
          />
          <FormControlLabel
            control={<Switch checked={hideManagerSuggestions} onChange={(e) => setHideManagerSuggestions(e.target.checked)} />}
            label="Hide manager suggestions"
          />
          <Button size="small" variant="outlined" onClick={handleSelectAllVisibleSuggestions}>
            Select all visible
          </Button>
          <Button size="small" variant="outlined" onClick={handleClearVisibleSuggestions}>
            Clear visible
          </Button>
        </Stack>}

        {filteredSuggestionRows.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {!latestRun ? "Generate suggestions to review your plan." : suggestions.length ? "No suggestions match these filters." : "No shifts suggested for this plan."}
          </Typography>
        ) : (
          <Stack spacing={1}>
            {groupedSuggestionBlocks.map((group, index) => (
              <Accordion
                key={group.key}
                expanded={expandedGroups[group.key] ?? index === 0}
                onChange={(_, expanded) => setExpandedGroups((prev) => ({ ...prev, [group.key]: expanded }))}
                disableGutters
                sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, overflow: "hidden" }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="body2" fontWeight={700}>{group.label}</Typography>
                    <Chip size="small" label={`${group.items.length} suggestion${group.items.length === 1 ? "" : "s"}`} />
                    <Chip size="small" label={`${group.items.filter((s) => selectedSet.has(s.suggestion_id)).length} selected`} />
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1}>
                    {group.items.map((s) => {
                      const selected = selectedSet.has(s.suggestion_id);
                      const recName = recruiterNameById.get(Number(s.recruiter_id)) || `#${s.recruiter_id}`;
                      const warnings = hasSuggestionWarnings(s);
                      return (
                        <Stack
                          key={s.suggestion_id}
                          direction={{ xs: "column", md: "row" }}
                          spacing={1.25}
                          justifyContent="space-between"
                          alignItems={{ xs: "flex-start", md: "center" }}
                          sx={{ p: 1.25, border: "1px solid", borderColor: warnings ? "warning.main" : "divider", borderRadius: 1 }}
                        >
                          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap alignItems="center" sx={{ minWidth: 0 }}>
                            <Checkbox
                              inputProps={{ "aria-label": `Select ${recName}, ${s.date} at ${s.start_time}` }}
                              disabled={!canApplySuggestion(s)}
                              checked={selected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedSuggestionIds((prev) => [...prev, s.suggestion_id]);
                                } else {
                                  setSelectedSuggestionIds((prev) => prev.filter((id) => id !== s.suggestion_id));
                                }
                              }}
                            />
                            <Typography variant="body2" fontWeight={600}>{recName}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {toSuggestionDateTime(s.date, s.start_time, s.timezone)} - {toSuggestionDateTime(s.date, s.end_time, s.timezone)}
                            </Typography>

                            <Chip size="small" variant="outlined" label={s.coverage_id?.replace(/^coverage-(\d+)$/, "Coverage $1") || "Coverage"} />
                            {warnings ? <Chip size="small" color="warning" label={`${s.conflicts.length} warning(s)`} /> : null}
                            {s.location_id ? (
                              <Chip
                                size="small"
                                variant="outlined"
                                label={
                                  departments.find((d) => Number(d.id) === Number(s.location_id))?.name ||
                                  `Department ${s.location_id}`
                                }
                              />
                            ) : null}
                            {warnings ? (
                              <Typography variant="caption" color="warning.dark" sx={{ maxWidth: 520 }}>
                                {Array.from(new Set(s.conflicts.map(formatLeaveConflictReason))).join(" ")}
                              </Typography>
                            ) : null}
                          </Stack>
                          <Box component="details" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
                            <Box component="summary" sx={{ cursor: "pointer" }}>Why this shift?</Box>
                            <Typography variant="body2">Score: {Number(s.score || 0).toFixed(2)}</Typography>
                            {s.reasons?.includes("fair_hours_balance") && <Typography variant="body2">Hours balanced across the team.</Typography>}
                            {s.reasons?.includes("available_window_match") && <Typography variant="body2">Availability covers this shift.</Typography>}
                          </Box>
                          {!canApplySuggestion(s) && <Chip size="small" label={s.status === "applied" ? "Applied" : "Unavailable for application"} />}
                        </Stack>
                      );
                    })}
                  </Stack>
                </AccordionDetails>
              </Accordion>
            ))}

            {visibleSuggestionRows.length < filteredSuggestionRows.length ? (
              <Button
                variant="outlined"
                onClick={() => setVisibleSuggestionCount((prev) => prev + DEFAULT_VISIBLE_SUGGESTIONS)}
              >
                Load more ({filteredSuggestionRows.length - visibleSuggestionRows.length} remaining)
              </Button>
            ) : null}
          </Stack>
        )}
      </Paper>

      <Accordion
        disableGutters
        expanded={runsExpanded}
        onChange={(_, expanded) => setRunsExpanded(expanded)}
        sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, overflow: "hidden" }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
            sx={{ width: "100%" }}
          >
            <Typography variant="subtitle1" fontWeight={700}>Runs history</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip size="small" label={`${runsTotal} total run${runsTotal === 1 ? "" : "s"}`} />
              <Chip size="small" label={`Page ${runsPage}`} />
              {runDetail?.run ? <Chip size="small" color="primary" label="Active run loaded" /> : null}
            </Stack>
          </Stack>
        </AccordionSummary>
        <AccordionDetails>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={runsStatusFilter}
                onChange={e => { setRunsPage(1); setRunsStatusFilter(e.target.value); }}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="preview">Preview</MenuItem>
                <MenuItem value="applied">Applied</MenuItem>
                <MenuItem value="failed">Failed</MenuItem>
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Search run"
              value={runsSearch}
              onChange={e => { setRunsPage(1); setRunsSearch(e.target.value); }}
              placeholder="run id, status, timezone"
            />
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>Rows</InputLabel>
              <Select
                label="Rows"
                value={runsPageSize}
                onChange={e => { setRunsPage(1); setRunsPageSize(Number(e.target.value)); }}
              >
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={20}>20</MenuItem>
                <MenuItem value={50}>50</MenuItem>
              </Select>
            </FormControl>
            <Button
              variant="outlined"
              onClick={() => fetchRuns({ page: runsPage, limit: runsPageSize })}
              disabled={runsLoading}
            >
              Refresh Runs
            </Button>
            <Button
              variant="outlined"
              color="error"
              onClick={handleBulkDeleteRuns}
              disabled={loading || selectedRunIds.length === 0}
            >
              Delete selected runs
            </Button>
            <FormControlLabel
              control={
                <Checkbox
                  checked={allVisibleRunsSelected}
                  indeterminate={someVisibleRunsSelected}
                  onChange={(e) => handleToggleAllVisibleRuns(e.target.checked)}
                />
              }
              label="Select all visible"
            />
            <Chip size="small" label={`Showing ${runs.length} of ${runsTotal}`} />
            <Chip size="small" color={selectedRunIds.length > 0 ? "warning" : "default"} label={`Selected: ${selectedRunIds.length}`} />
          </Stack>

          <Stack spacing={1}>
            {runs.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No runs yet.</Typography>
            ) : (
              runs.map((r) => (
                <Stack
                  key={r.run_id}
                  direction={{ xs: "column", md: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", md: "center" }}
                  sx={{ p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 1 }}
                >
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                    <Checkbox
                      checked={selectedRunIds.includes(r.run_id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedRunIds((prev) =>
                          checked ? Array.from(new Set([...prev, r.run_id])) : prev.filter((id) => id !== r.run_id)
                        );
                      }}
                    />
                    <Typography variant="body2">
                      {String(r.run_id).slice(0, 10)}... • {r.status} • {r.range_start_date} to {r.range_end_date} ({r.timezone || "UTC"})
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" onClick={() => loadRunDetail(r.run_id)}>Open</Button>
                    <Button size="small" onClick={() => setSmartShiftAuditRunId(r.run_id)}>Admin activity</Button>
                    <Button size="small" color="error" onClick={() => handleDeleteRun(r.run_id)}>Delete</Button>
                  </Stack>
                </Stack>
              ))
            )}
          </Stack>

          {runsTotal > runsPageSize ? (
            <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ xs: "stretch", md: "center" }} sx={{ mt: 1.5 }}>
              <Pagination
                page={runsPage}
                count={Math.max(1, Math.ceil(runsTotal / runsPageSize))}
                onChange={(_, page) => setRunsPage(page)}
                color="primary"
                shape="rounded"
                size="small"
              />
              <Typography variant="caption" color="text.secondary">
                Closed by default to keep the planner focused. Open this section when you need past preview/apply runs.
              </Typography>
            </Stack>
          ) : null}

          {runDetail?.run ? (
            <Box sx={{ mt: 1.5, p: 1.25, border: "1px dashed", borderColor: "divider", borderRadius: 1 }}>
              <Typography variant="body2" fontWeight={700}>Active run: {runDetail.run.run_id}</Typography>
              <Typography variant="caption" color="text.secondary">
                suggested {runDetail.run.suggested_count} • applied {runDetail.run.applied_count} • failed {runDetail.run.failed_count}
              </Typography>
            </Box>
          ) : null}
        </AccordionDetails>
      </Accordion>

      <Drawer
        anchor="right"
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        sx={{ "& .MuiDrawer-paper": { width: { xs: "100%", sm: 460 }, p: 2 } }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" fontWeight={700}>Smart Shift Guide</Typography>
            <Button size="small" onClick={() => setGuideOpen(false)}>Close</Button>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            End-to-end guide for planning shifts quickly and safely.
          </Typography>

          <TutorialHelpCard
            tutorialGroup={SHIFT_MANAGEMENT_TUTORIAL_GROUP}
            title="Quick tutorial"
            body="Watch the Smart Shift walkthrough while you set coverage, generate suggestions, and apply shifts."
            watchLabel="Watch tutorial"
            moreLabel="More walkthroughs"
            youtubeLabel="Watch on YouTube"
            closeLabel="Close"
            compact
          />

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>1) Quick workflow</Typography>
            <Typography variant="body2">
              1. Pick dates and a department. 2. Review the selected and eligible employees.
              3. Set coverage row(s). 4. Generate suggestions. 5. Review and Apply Selected.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>2) Department and employee picker</Typography>
            <Typography variant="body2">
              The planner initially selects all employees in scope. Clear selection removes everyone.
              The availability filter narrows the pool. Matching availability is always required.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>3) Headcount vs selected employees</Typography>
            <Typography variant="body2">
              Headcount means how many employees are required per coverage slot.
              Selected employees form the pool. Eligible employees pass the current filters.
              Smart Shift checks each proposed shift for availability, leave, overlap and weekly limits.
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              Example: IT has 20 staff. If headcount = 10, Smart Shift tries to place 10 per slot.
              If headcount = 1, it places 1 per slot even if 10 employees are selected.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>4) New employees with no availability</Typography>
            <Typography variant="body2">
              Open <strong>Set Team Availability</strong>, choose employees, days, hours and timezone,
              then review the new weekly rules. Confirm to save. Existing coverage, rules and exceptions stay in place.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>5) Range health chips</Typography>
            <Typography variant="body2">
              Open Advanced settings to compare the loaded schedule with weekly targets for the selected period.
              Use <strong>Select below target</strong> or <strong>Select unscheduled</strong> for targeted fixes.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>6) Availability-only mode</Typography>
            <Typography variant="body2">
              Toggle <strong>Apply only employees with submitted availability</strong> to exclude employees
              who lack an active rule or available exception in this period. Every proposed shift must still fit available hours.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>7) Suggestions panel controls</Typography>
            <Typography variant="body2">
              Group by Week/Day/Employee, focus a specific week, show selected only, warnings only,
              and filter by employee to manage large result sets.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>8) Runs history</Typography>
            <Typography variant="body2">
              Use runs to reopen previous previews/applies. Keep list compact by default and refresh when needed.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>9) Manager policy: hide employee availability tab</Typography>
            <Typography variant="body2">
              Turn on <strong>Hide employee availability tab</strong> to block self-service availability for employees.
              This does not remove manager-side planning tools.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>10) Employee access overrides (bulk)</Typography>
            <Typography variant="body2">
              In <strong>Availability Report</strong>, use department/employee filters and
              <strong> Grant access for selected/filter</strong> to allow exceptions even when global hide is ON.
              Use <strong>Remove access</strong> to revoke those exceptions in bulk.
            </Typography>
          </Box>

          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>11) What this does not change</Typography>
            <Typography variant="body2">
              Only Apply Selected creates shifts. The existing payroll, leave, overlap and swap rules still apply.
            </Typography>
          </Box>
        </Stack>
      </Drawer>

      <Drawer
        anchor="right"
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        sx={{ "& .MuiDrawer-paper": { width: { xs: "100%", sm: 620 }, p: 2 } }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" fontWeight={700}>Availability Report</Typography>
            <Button size="small" onClick={() => setReportOpen(false)}>Close</Button>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            One-click manager report for employee availability inputs, exceptions, and blocked-day reasons.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {reportRangeLabel}
          </Typography>

          <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Department</InputLabel>
              <Select
                label="Department"
                value={reportDepartmentId}
                onChange={(e) => {
                  setReportDepartmentId(e.target.value);
                  setReportEmployeeIds([]);
                }}
              >
                <MenuItem value=""><em>All departments</em></MenuItem>
                {departments.map((dept) => (
                  <MenuItem key={`report-dept-${dept.id}`} value={String(dept.id)}>
                    {dept.name || `Department #${dept.id}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 240 }}>
              <InputLabel>Employees</InputLabel>
              <Select
                multiple
                label="Employees"
                value={reportEmployeeIds}
                onChange={(e) => setReportEmployeeIds(normalizeIdList(e.target.value))}
                renderValue={(selected) =>
                  selected.length
                    ? selected.map((id) => recruiterNameById.get(Number(id)) || `#${id}`).join(", ")
                    : "All in filter"
                }
              >
                {reportRecruiterOptions.map((r) => (
                  <MenuItem key={`report-rec-${r.id}`} value={Number(r.id)}>
                    {r.name || `${r.first_name || ""} ${r.last_name || ""}`.trim() || `#${r.id}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              onClick={async () => {
                await Promise.all([loadAvailabilityReport(), loadAvailabilityOverrides()]);
              }}
              disabled={reportLoading || reportOverrideLoading}
            >
              Refresh
            </Button>
          </Stack>

          <Paper variant="outlined" sx={{ p: 1.25 }}>
            <Typography variant="subtitle2" fontWeight={700}>
              Employee Availability Access Overrides
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Use this when global "Hide employee availability tab" is ON. Overrides allow selected employees to still access and submit their availability.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="contained"
                onClick={() => applyAvailabilityOverride(true)}
                disabled={reportOverrideLoading}
              >
                Grant access for selected/filter
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="warning"
                onClick={() => applyAvailabilityOverride(false)}
                disabled={reportOverrideLoading}
              >
                Remove access for selected/filter
              </Button>
              <Chip
                size="small"
                label={`Overrides in report: ${Object.values(reportOverrideByRecruiter).filter(Boolean).length}`}
                color="info"
              />
            </Stack>
          </Paper>

          <Tabs value={reportTab} onChange={(_, v) => setReportTab(v)}>
            <Tab label="Summary" value="summary" />
            <Tab label="Details" value="details" />
          </Tabs>

          {reportLoading ? (
            <Alert severity="info">Loading report...</Alert>
          ) : reportError ? (
            <Alert severity="error">{reportError}</Alert>
          ) : null}

          {reportTab === "summary" ? (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip label={`Employees: ${reportData?.summary?.employees ?? 0}`} />
                <Chip label={`With availability: ${reportData?.summary?.with_availability ?? 0}`} color="success" />
                <Chip label={`Without availability: ${reportData?.summary?.without_availability ?? 0}`} color="warning" />
                <Chip label={`Overrides enabled: ${reportData?.summary?.availability_override_enabled ?? 0}`} color="info" />
                <Chip label={`Blocked days total: ${reportData?.summary?.blocked_days_total ?? 0}`} />
                <Chip label={`Range days: ${reportData?.summary?.date_span_days ?? 0}`} />
              </Stack>

              {!reportItems.length ? (
                <Typography variant="body2" color="text.secondary">No report rows.</Typography>
              ) : (
                reportItems.map((row) => (
                  <Paper key={`report-row-${row.recruiter_id}`} variant="outlined" sx={{ p: 1.25 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>{row.name || `#${row.recruiter_id}`}</Typography>
                        <Typography variant="caption" color="text.secondary">{row.email || "—"}</Typography>
                      </Box>
                      <Button
                        size="small"
                        onClick={() => {
                          setReportRecruiterId(String(row.recruiter_id));
                          setReportTab("details");
                        }}
                      >
                        View details
                      </Button>
                    </Stack>
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                      <Chip size="small" label={`Rules: ${row?.summary?.rules_count ?? 0}`} />
                      <Chip size="small" label={`Exceptions: ${row?.summary?.exceptions_count ?? 0}`} />
                      <Chip size="small" label={`Leaves: ${row?.summary?.leave_count ?? 0}`} />
                      <Chip
                        size="small"
                        label={
                          (row?.availability_override ?? reportOverrideByRecruiter[Number(row?.recruiter_id)])
                            ? "Availability access: override ON"
                            : "Availability access: default"
                        }
                        color={
                          (row?.availability_override ?? reportOverrideByRecruiter[Number(row?.recruiter_id)])
                            ? "info"
                            : "default"
                        }
                      />
                      <Chip size="small" label={`Schedulable: ${row?.summary?.schedulable_days ?? 0}`} color="success" />
                      <Chip size="small" label={`Blocked: ${row?.summary?.blocked_days ?? 0}`} color={(row?.summary?.blocked_days ?? 0) > 0 ? "warning" : "default"} />
                    </Stack>
                  </Paper>
                ))
              )}
            </Stack>
          ) : (
            <Stack spacing={1.25}>
              <FormControl size="small">
                <InputLabel>Employee</InputLabel>
                <Select
                  label="Employee"
                  value={reportRecruiterId}
                  onChange={(e) => setReportRecruiterId(e.target.value)}
                >
                  {reportItems.map((row) => (
                    <MenuItem key={`report-emp-${row.recruiter_id}`} value={String(row.recruiter_id)}>
                      {row.name || `#${row.recruiter_id}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {selectedReportItem ? (
                <Stack spacing={1}>
                  <Paper variant="outlined" sx={{ p: 1.25 }}>
                    <Typography variant="body2" fontWeight={700}>Employee Inputs</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Rules: {selectedReportItem?.rules?.length ?? 0} • Exceptions: {selectedReportItem?.exceptions?.length ?? 0}
                    </Typography>
                    <Box sx={{ mt: 0.75 }}>
                      <Chip
                        size="small"
                        label={
                          (selectedReportItem?.availability_override ??
                            reportOverrideByRecruiter[Number(selectedReportItem?.recruiter_id)])
                            ? "Availability access override: ON"
                            : "Availability access override: OFF"
                        }
                        color={
                          (selectedReportItem?.availability_override ??
                            reportOverrideByRecruiter[Number(selectedReportItem?.recruiter_id)])
                            ? "info"
                            : "default"
                        }
                      />
                    </Box>
                    <Box sx={{ mt: 1 }}>
                      {(selectedReportItem?.rules || []).slice(0, 12).map((r) => (
                        <Typography key={`rr-${r.id}`} variant="body2">
                          {(DOW_LABEL_BY_VALUE.get(Number(r.day_of_week)) || `DOW ${r.day_of_week}`)} • {r.start_time} - {r.end_time} • {r.status}
                        </Typography>
                      ))}
                      {(selectedReportItem?.rules || []).length > 12 ? (
                        <Typography variant="caption" color="text.secondary">
                          +{(selectedReportItem?.rules || []).length - 12} more rules
                        </Typography>
                      ) : null}
                    </Box>
                    {(selectedReportItem?.exceptions || []).length ? (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="text.secondary">Exceptions in range</Typography>
                        {(selectedReportItem?.exceptions || []).slice(0, 10).map((ex) => (
                          <Typography key={`rex-${ex.id}`} variant="body2">
                            {ex.date} • {ex.exception_type}
                            {ex.start_time && ex.end_time ? ` • ${ex.start_time}-${ex.end_time}` : ""}
                          </Typography>
                        ))}
                      </Box>
                    ) : null}
                    {selectedReportItem?.preference ? (
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="caption" color="text.secondary">Scheduling preferences</Typography>
                        <Typography variant="body2">
                          Max hours/week: {selectedReportItem.preference.max_hours_per_week ?? "—"} • Min rest: {selectedReportItem.preference.min_hours_between_shifts ?? "—"}h
                        </Typography>
                        <Typography variant="body2">
                          Preferred days: {Array.isArray(selectedReportItem.preference.preferred_days) && selectedReportItem.preference.preferred_days.length
                            ? selectedReportItem.preference.preferred_days
                                .map((n) => DOW_LABEL_BY_VALUE.get(Number(n)) || String(n))
                                .join(", ")
                            : "—"}
                        </Typography>
                      </Box>
                    ) : null}
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 1.25 }}>
                    <Typography variant="body2" fontWeight={700}>Blocked Date Reasons</Typography>
                    {!(selectedReportItem?.missing_by_date || []).length ? (
                      <Typography variant="body2" color="text.secondary">No blocked dates in current range.</Typography>
                    ) : (
                      <Stack spacing={0.5} sx={{ mt: 1 }}>
                        {(selectedReportItem?.missing_by_date || []).slice(0, 60).map((m, idx) => (
                          <Typography key={`rm-${idx}`} variant="body2">
                            {m.date} • {m.message || "Review this date’s availability."}
                          </Typography>
                        ))}
                        {(selectedReportItem?.missing_by_date || []).length > 60 ? (
                          <Typography variant="caption" color="text.secondary">
                            +{(selectedReportItem?.missing_by_date || []).length - 60} more reason rows
                          </Typography>
                        ) : null}
                      </Stack>
                    )}
                  </Paper>
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">No employee selected.</Typography>
              )}
            </Stack>
          )}
        </Stack>
      </Drawer>
      <ShiftAdminAuditTimeline
        open={Boolean(smartShiftAuditRunId)}
        onClose={() => setSmartShiftAuditRunId(null)}
        title="Smart Shift admin activity"
        entityTypes={["smart_shift_run"]}
        entityId={smartShiftAuditRunId}
      />
      <ShiftAdminAuditTimeline
        open={smartShiftAuditOpen}
        onClose={() => setSmartShiftAuditOpen(false)}
        title="Smart Shift admin activity"
        emptyText="No Smart Shift admin activity recorded yet."
        entityTypes={["smart_shift_run", "smart_shift_rule", "smart_shift_exception", "smart_shift_preference"]}
      />
    </Stack>
  );
};

export default SmartShiftPlannerPanel;
