import React from 'react';
import Card from '@/Components/Dashboard/Card';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts';
import { formatDurationMinutes } from '@/lib/duration';

const TrendChart = ({
    data,
    title,
    description,
    series,
    xAxis = {
        dataKey: 'date',
        type: 'category',
        formatter: (value) => new Date(value).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        })
    },
    yAxis = {
        formatter: (value) => value
    },
    tooltip = {
        formatter: (value) => value
    },
    colors = ['var(--chart-1)', 'var(--chart-5)', 'var(--chart-6)', 'var(--chart-2)']
}) => {
    return (
        <Card>
            <Card.Header>
                <Card.Title>{title}</Card.Title>
                {description && (
                    <Card.Description>{description}</Card.Description>
                )}
            </Card.Header>
            <Card.Content>
                <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                            data={data}
                            margin={{
                                top: 5,
                                right: 30,
                                left: 20,
                                bottom: 5
                            }}
                        >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis
                                dataKey={xAxis.dataKey}
                                type={xAxis.type}
                                tickFormatter={xAxis.formatter}
                            />
                            <YAxis tickFormatter={yAxis.formatter} width={yAxis.width ?? 100} />
                            <Tooltip
                                formatter={tooltip.formatter}
                                labelFormatter={xAxis.formatter}
                            />
                            {series.length > 1 && <Legend />}
                            {series.map((s, index) => (
                                <Line
                                    key={s.dataKey}
                                    type="monotone"
                                    dataKey={s.dataKey}
                                    name={s.name}
                                    stroke={colors[index % colors.length]}
                                    strokeWidth={2}
                                    dot={false}
                                    activeDot={{ r: 6 }}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </Card.Content>
        </Card>
    );
};

export const formatters = {
    percentage: (value) => `${Math.round(value)}%`,
    duration: (minutes) => formatDurationMinutes(Number(minutes)),
    number: (value) => value.toLocaleString(),
    currency: (value) => new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(value),
    date: (value) => new Date(value).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    }),
    decimal: (value) => Number(value).toFixed(1)
};

export default TrendChart;
