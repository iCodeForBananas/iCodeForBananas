"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** The workout tracker's weight-over-time chart, loaded on demand. */
export default function WeightChart({
  data,
  ticks,
  narrow,
  exercises,
  focused,
  onToggle,
}: {
  data: Record<string, number | string | null>[];
  ticks: number[];
  narrow: boolean;
  exercises: { name: string; color: string }[];
  focused: string | null;
  onToggle: (name: string) => void;
}) {
  return (
    <ResponsiveContainer width='100%' height='100%'>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray='3 3' stroke='var(--ds-color-border-subtle)' />
        <XAxis
          dataKey='t'
          type='number'
          scale='time'
          domain={["dataMin", "dataMax"]}
          ticks={ticks}
          fontSize={narrow ? 10 : 11}
          tickFormatter={(t) => {
            const dt = new Date(t);
            return `${dt.getMonth() + 1}/${dt.getDate()}`;
          }}
        />
        <YAxis fontSize={narrow ? 10 : 11} unit=' lbs' />
        <Tooltip
          labelFormatter={(t) =>
            new Date(t).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            })
          }
        />
        <Legend
          data-track='workout-tracker.weight-chart.toggle'
          wrapperStyle={{ fontSize: "12px", cursor: "pointer" }}
          onClick={(e) => onToggle(e.value as string)}
        />
        {exercises.map((ex) => (
          <Line
            key={ex.name}
            type='monotone'
            dataKey={ex.name}
            stroke={ex.color}
            strokeWidth={2}
            dot={{ r: 3 }}
            connectNulls
            hide={focused != null && focused !== ex.name}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
