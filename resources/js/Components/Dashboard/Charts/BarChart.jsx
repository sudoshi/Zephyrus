import React from 'react';
import { Bar } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
} from 'chart.js';
import { useDarkMode } from '@/hooks/useDarkMode';
import { chartToken, resolveChartColor } from './chartTokens';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
);

const buildDefaultOptions = (isDark) => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            display: false,
            labels: { color: chartToken('text-secondary', isDark), font: { size: 12 } }
        },
        tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: chartToken('background', isDark),
            titleColor: chartToken('text-primary', isDark),
            bodyColor: chartToken('text-secondary', isDark),
            borderColor: chartToken('border', isDark),
            borderWidth: 1,
            padding: 12,
            bodySpacing: 8,
            titleSpacing: 8,
            cornerRadius: 8,
            displayColors: true,
            boxWidth: 8,
            boxHeight: 8,
            boxPadding: 4,
            usePointStyle: true,
            callbacks: {
                label: function(context) {
                    const value = context.parsed.x || context.parsed.y;
                    return `${context.dataset.label || ''}: ${value}`;
                }
            }
        }
    },
    scales: {
        x: {
            grid: {
                display: false,
                drawBorder: false
            },
            ticks: {
                color: chartToken('text-secondary', isDark),
                font: {
                    size: 12
                }
            }
        },
        y: {
            grid: {
                color: chartToken('border', isDark),
                drawBorder: false
            },
            ticks: {
                color: chartToken('text-secondary', isDark),
                font: {
                    size: 12
                },
                padding: 8
            },
            beginAtZero: true
        }
    }
});

// Pages pass dataset colours as token references; a canvas needs real colours.
const resolveDatasets = (data, isDark) => ({
    ...data,
    datasets: (data?.datasets ?? []).map((dataset) => ({
        ...dataset,
        backgroundColor: Array.isArray(dataset.backgroundColor)
            ? dataset.backgroundColor.map((color) => resolveChartColor(color, isDark))
            : resolveChartColor(dataset.backgroundColor, isDark),
        borderColor: resolveChartColor(dataset.borderColor, isDark),
    })),
});

export const BarChart = ({ data, options = {} }) => {
    const [isDarkMode] = useDarkMode();
    const defaultOptions = buildDefaultOptions(isDarkMode);
    const chartOptions = {
        ...defaultOptions,
        ...options,
        plugins: {
            ...defaultOptions.plugins,
            ...options.plugins,
            // A page that only turns the legend on keeps the themed label colour.
            legend: { ...defaultOptions.plugins.legend, ...options.plugins?.legend,
                labels: { ...defaultOptions.plugins.legend.labels, ...options.plugins?.legend?.labels } }
        },
        scales: {
            ...defaultOptions.scales,
            ...options.scales
        }
    };

    return <Bar data={resolveDatasets(data, isDarkMode)} options={chartOptions} />;
};

export default BarChart;
