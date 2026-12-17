import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatShortDay, formatReadableDate } from '../utils/date';

function CustomTooltip({ active, payload, valueLabel }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const displayValue = payload[0].value;

  return (
    <div
      style={{
        background: 'rgba(255, 255, 255, 0.96)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: '1px solid rgba(82, 120, 245, 0.18)',
        borderRadius: 16,
        padding: '12px 15px',
        boxShadow: '0 16px 36px -12px rgba(32, 43, 69, 0.2)',
        minWidth: 170,
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: '#8290A8',
          marginBottom: 4,
        }}
      >
        {formatReadableDate(point.date)}
      </div>
      <div
        className="num-tabular"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 21,
          fontWeight: 800,
          color: '#202B45',
          display: 'flex',
          alignItems: 'baseline',
          gap: 5,
        }}
      >
        <span>{displayValue}</span>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: '#5278F5' }}>mg/dL</span>
      </div>
      <div style={{ fontSize: 12, color: '#4B5973', marginTop: 2 }}>
        {valueLabel || point.slotLabel || `${point.count || 1} reading${point.count === 1 ? '' : 's'}`}
      </div>
      {typeof point.highest === 'number' && typeof point.lowest === 'number' && point.count > 1 && (
        <div
          className="num-tabular"
          style={{
            marginTop: 7,
            paddingTop: 7,
            borderTop: '1px solid rgba(32,43,69,0.07)',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: '#8290A8',
          }}
        >
          <span>Low: {point.lowest}</span>
          <span>High: {point.highest}</span>
        </div>
      )}
    </div>
  );
}

export default function GlucoseTrendChart({
  data = [],
  dataKey = 'average',
  valueLabel,
  height = 290,
  gradientId = 'sweetyChartFill',
}) {
  if (!data || data.length === 0) return null;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 14, right: 16, left: -8, bottom: 6 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5278F5" stopOpacity={0.28} />
              <stop offset="65%" stopColor="#E9E8FF" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#DDF8EC" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 4"
            vertical={false}
            stroke="rgba(32, 43, 69, 0.08)"
          />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDay}
            tick={{ fill: '#8290A8', fontSize: 12, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
            minTickGap={22}
          />
          <YAxis
            domain={['dataMin - 15', 'dataMax + 15']}
            tick={{ fill: '#8290A8', fontSize: 12, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
            width={48}
            unit=""
          />
          <Tooltip
            content={<CustomTooltip valueLabel={valueLabel} />}
            cursor={{ stroke: 'rgba(82, 120, 245, 0.35)', strokeWidth: 1.5, strokeDasharray: '4 4' }}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke="#5278F5"
            strokeWidth={3}
            fill={`url(#${gradientId})`}
            activeDot={{
              r: 6,
              fill: '#5278F5',
              stroke: '#FFFFFF',
              strokeWidth: 3,
            }}
            dot={{
              r: data.length <= 16 ? 4 : 0,
              fill: '#FFFFFF',
              stroke: '#5278F5',
              strokeWidth: 2.2,
            }}
            animationDuration={650}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
