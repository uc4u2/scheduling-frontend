import React from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDateTimeInTz } from "../../utils/datetime";
import { getUserTimezone } from "../../utils/timezone";

export const panel = {
  p: { xs: 1.75, md: 2.25 }, minWidth: 0, bgcolor: "#fff", backgroundImage: "none",
  borderColor: "#dfe5eb", borderRadius: 2.5, boxShadow: "0 2px 4px #162e4805",
};
export const grid = {
  display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "repeat(2,minmax(0,1fr))" }, gap: 2,
};

export function Panel({ title, note, children }) {
  return <Paper variant="outlined" sx={panel}>
    <Typography fontSize={17} fontWeight={700}>{title}</Typography>
    {note && <Typography variant="body2" sx={{ color: "#506479", mt: 0.5 }}>{note}</Typography>}
    {children}
  </Paper>;
}

export function Summary({ items }) {
  return <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: {
    xs: "minmax(0,1fr)", sm: "repeat(2,minmax(0,1fr))", lg: "repeat(4,minmax(0,1fr))",
  } }}>
    {items.map(([label, text, note, Icon, tone = "#a63e14"]) => (
      <Paper variant="outlined" key={label} sx={{ ...panel, display: "flex", flexDirection: "column", gap: 0.7 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          <Icon aria-hidden sx={{ fontSize: 21, color: tone }} />
          <Typography fontWeight={600} fontSize={14} color="#43586a">{label}</Typography>
        </Stack>
        <Typography sx={{ fontSize: "clamp(21px,1.6vw,28px)", fontWeight: 720, lineHeight: 1.25,
          letterSpacing: "-.025em", color: tone, overflowWrap: "anywhere" }}>{text}</Typography>
        <Typography fontSize={14} color="#56697b">{note}</Typography>
      </Paper>
    ))}
  </Box>;
}

export const colors = ["#c74c13", "#2064ad", "#158070", "#724db1", "#9f4563", "#577086"];
export function Trend({ points = [], lines, range = "1h", label, month = false }) {
  const populated = lines.filter(([key]) => points.filter(p => Number.isFinite(p[key])).length >= 2);
  const zone = getUserTimezone();
  const date = (at, full = false) => month ? at : formatDateTimeInTz(at, zone, full ?
    { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" } :
    range === "1h" ? { hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric",
      ...(range === "24h" ? { hour: "2-digit" } : {}) });
  if (!populated.length) return <Typography sx={{ py: 3, color: "#516579" }}>
    A trend needs at least two recorded measurements. Check again after collection.
  </Typography>;
  const axes = [...new Set(populated.map(([, , unit]) => unit))];
  return <Box role="group" aria-label={label} sx={{ minWidth: 0, mt: 2 }}>
    <Box sx={{ height: 232 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid stroke="#e6ecf1" vertical={false} />
          <XAxis dataKey="at" tickFormatter={at => date(at)} minTickGap={38} fontSize={12} />
          {axes.map((unit, i) => <YAxis key={unit} yAxisId={unit} orientation={i ? "right" : "left"}
            width={47} fontSize={12} tickFormatter={n => n + (unit === "%" ? "%" : "")} />)}
          <Tooltip labelFormatter={at => date(at, true) + (month ? "" : " " + zone)}
            formatter={(n, name) => [Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 }), name]} />
          <Legend wrapperStyle={{ fontSize: 13, paddingTop: 8 }} />
          {populated.map(([key, name, unit], i) => <Line key={key} yAxisId={unit} name={name + " · " + unit}
            dataKey={key} isAnimationActive={false} stroke={colors[i]} strokeWidth={2.5}
            dot={points.length < 4} activeDot={{ r: 4 }} connectNulls={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </Box>
    <Typography variant="body2" color="#516579">{populated.map(([key, name, unit]) => {
      const current = [...points].reverse().find(p => Number.isFinite(p[key]));
      return name + " " + current[key].toLocaleString() + " " + unit;
    }).join(" · ")}</Typography>
  </Box>;
}
