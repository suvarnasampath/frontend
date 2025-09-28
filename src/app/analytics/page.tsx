"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Papa from "papaparse";
import { Sparklines, SparklinesLine } from "react-sparklines";
import Plotly from "react-plotly.js";
import Layout from "@/app/components/Layout";


// ✅ Dynamic import with correct typing
const Plot = dynamic(() => import("react-plotly.js"), {
    ssr: false,
}) as React.ComponentType<React.ComponentProps<typeof Plotly>>;


interface ApartmentRow {
    unit_id: string;
    occupancy_status: string;
    rate: string;
    lease_start?: string;
    lease_end?: string;
}


interface MarketRow {
    competitor: string;
    avg_rate: string;
    occupancy: string;
}


export default function AnalyticsPage() {
    const [apartmentData, setApartmentData] = useState<ApartmentRow[]>([]);
    const [marketData, setMarketData] = useState<MarketRow[]>([]);
    const [filter, setFilter] = useState("all");
    const [activeTab, setActiveTab] = useState("occupancy");
    const [dateRange, setDateRange] = useState({ start: "", end: "" });
    const [role, setRole] = useState<string | null>(null);


    // ✅ Load role only on client
    useEffect(() => {
        if (typeof window !== "undefined") {
            setRole(localStorage.getItem("role"));
        }
    }, []);


    // Load CSVs on mount
    useEffect(() => {
        Papa.parse("/data/apartment_ops.csv", {
            download: true,
            header: true,
            complete: (results: any) => {
                const rows = (results.data as ApartmentRow[]).filter(
                    (d) => d.unit_id && d.rate // remove empty rows
                );
                setApartmentData(rows);
            },
        });
        Papa.parse("/data/market_benchmark.csv", {
            download: true,
            header: true,
            complete: (results: any) => {
                const rows = (results.data as MarketRow[]).filter(
                    (d) => d.competitor && d.avg_rate
                );
                setMarketData(rows);
            },
        });
    }, []);




    // Apply filters
    const filteredData = apartmentData.filter((d) => {
        if (filter !== "all" && d.occupancy_status !== filter) return false;


        if (dateRange.start || dateRange.end) {
            const startDate = dateRange.start ? new Date(dateRange.start) : null;
            const endDate = dateRange.end ? new Date(dateRange.end) : null;
            const leaseStart = d.lease_start
                ? new Date(d.lease_start.split("-").reverse().join("-"))
                : null;


            if (leaseStart) {
                if (startDate && leaseStart < startDate) return false;
                if (endDate && leaseStart > endDate) return false;
            }
        }
        return true;
    });


    // KPI metrics
    const totalUnits = filteredData.length;
    const occupiedCount = filteredData.filter(
        (d) => d.occupancy_status === "occupied"
    ).length;
    const vacantCount = filteredData.filter(
        (d) => d.occupancy_status === "vacant"
    ).length;
    const occupancyRate = totalUnits
        ? ((occupiedCount / totalUnits) * 100).toFixed(1)
        : "0";
    const avgRent =
        filteredData.reduce((acc, d) => acc + (parseFloat(d.rate) || 0), 0) /
        (totalUnits || 1);


    // Forecasting logic for rent
    const rentValues = filteredData.map((d) => parseFloat(d.rate) || 0);
    const x = rentValues.map((_, i) => i + 1);
    const meanX = x.reduce((a, b) => a + b, 0) / (x.length || 1);
    const meanY = rentValues.reduce((a, b) => a + b, 0) / (rentValues.length || 1);
    const slope =
        x.reduce((acc, xi, i) => acc + (xi - meanX) * (rentValues[i] - meanY), 0) /
        (x.reduce((acc, xi) => acc + (xi - meanX) ** 2, 0) || 1);
    const intercept = meanY - slope * meanX;
    const forecast = x
        .concat([x.length + 1, x.length + 2, x.length + 3])
        .map((xi) => slope * xi + intercept);


    // Lease expiry counts
    const expiryCounts: Record<string, number> = {};
    filteredData.forEach((d) => {
        if (d.lease_end) {
            const month = d.lease_end.slice(3, 10); // "MM-YYYY"
            expiryCounts[month] = (expiryCounts[month] || 0) + 1;
        }
    });


    // ✅ Prevent hydration error: wait until role is loaded
    if (!role) {
        return <div className="p-6">Loading...</div>;
    }


    return (
        <Layout
            role={typeof window !== "undefined" ? localStorage.getItem("role") : null}
        >
            <div className="p-6 bg-gray-100 dark:bg-gray-900 min-h-screen">
                <h1 className="text-3xl font-bold mb-6">📊 Lessor Analytics Dashboard</h1>


                {/* KPI Summary */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
                    <div className="bg-white dark:bg-gray-800 shadow-md rounded-xl p-4 text-center">
                        <p className="text-sm text-gray-500">Total Units</p>
                        <p className="text-2xl font-bold">{totalUnits}</p>
                        <Sparklines data={rentValues} limit={10}>
                            <SparklinesLine color="blue" />
                        </Sparklines>
                    </div>
                    <div className="bg-white dark:bg-gray-800 shadow-md rounded-xl p-4 text-center">
                        <p className="text-sm text-gray-500">Occupancy %</p>
                        <p className="text-2xl font-bold">{occupancyRate}%</p>
                        <Sparklines data={[...Array(10)].map(() => Math.random() * 100)}>
                            <SparklinesLine color="green" />
                        </Sparklines>
                    </div>
                    <div className="bg-white dark:bg-gray-800 shadow-md rounded-xl p-4 text-center">
                        <p className="text-sm text-gray-500">Avg Rent</p>
                        <p className="text-2xl font-bold">${avgRent.toFixed(2)}</p>
                        <Sparklines data={rentValues.slice(-10)}>
                            <SparklinesLine color="orange" />
                        </Sparklines>
                    </div>
                    <div className="bg-white dark:bg-gray-800 shadow-md rounded-xl p-4 text-center">
                        <p className="text-sm text-gray-500">Vacant Units</p>
                        <p className="text-2xl font-bold text-red-500">{vacantCount}</p>
                        <Sparklines data={[...Array(10)].map(() => Math.random() * 10)}>
                            <SparklinesLine color="red" />
                        </Sparklines>
                    </div>
                </div>


                {/* Filters */}
                <div className="flex flex-wrap gap-4 mb-6 items-center">
                    <div>
                        <label className="text-gray-700 dark:text-gray-300 mr-2">Units:</label>
                        <select
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="border rounded px-3 py-2 dark:bg-gray-800"
                        >
                            <option value="all">All</option>
                            <option value="occupied">Occupied</option>
                            <option value="vacant">Vacant</option>
                        </select>
                    </div>
                    <div className="flex gap-2 items-center">
                        <label className="text-gray-700 dark:text-gray-300">Lease Start:</label>
                        <input
                            type="date"
                            value={dateRange.start}
                            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                            className="border rounded px-2 py-1 dark:bg-gray-800"
                        />
                        <span>-</span>
                        <input
                            type="date"
                            value={dateRange.end}
                            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                            className="border rounded px-2 py-1 dark:bg-gray-800"
                        />
                    </div>
                </div>


                {/* Tabs */}
                <div className="flex gap-4 mb-6">
                    {["occupancy", "rates", "benchmarking", "units", "floorplan", "expiry"].map(
                        (tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-2 rounded ${activeTab === tab
                                    ? "bg-blue-600 text-white"
                                    : "bg-gray-200 dark:bg-gray-700"
                                    }`}
                            >
                                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                            </button>
                        )
                    )}
                </div>


                {/* Occupancy Chart */}
                {activeTab === "occupancy" && (
                    <Plot
                        data={[
                            {
                                labels: ["Occupied", "Vacant"],
                                values: [occupiedCount, vacantCount],
                                type: "pie",
                                marker: { colors: ["#3b82f6", "#f87171"] },
                            },
                        ]}
                        layout={{ title: "Occupancy Distribution" }}
                    />
                )}


                {/* Rates Chart + Forecast */}
                {activeTab === "rates" && (
                    <Plot
                        data={[
                            {
                                x: filteredData.map((d) => d.unit_id),
                                y: rentValues,
                                type: "bar",
                                marker: { color: "#3b82f6" },
                                name: "Actual Rates",
                            },
                            {
                                x: [...x, x.length + 1, x.length + 2, x.length + 3],
                                y: forecast,
                                type: "scatter",
                                mode: "lines",
                                line: { dash: "dot", color: "orange" },
                                name: "Forecasted Rent",
                            },
                        ]}
                        layout={{
                            title: `Unit Rates with Forecast (Avg: $${avgRent.toFixed(2)})`,
                            xaxis: { title: "Unit" },
                            yaxis: { title: "Rate ($)" },
                        }}
                    />
                )}


                {/* Benchmarking */}
                {activeTab === "benchmarking" && (
                    <Plot
                        data={[
                            {
                                x: [...marketData.map((d) => d.competitor), "Our Apartments"],
                                y: [...marketData.map((d) => parseFloat(d.avg_rate)), avgRent],
                                type: "bar",
                                name: "Avg Rate",
                                marker: { color: "#3b82f6" },
                            },
                            {
                                x: marketData.map((d) => d.competitor),
                                y: marketData.map((d) => parseFloat(d.occupancy)),
                                type: "scatter",
                                mode: "lines+markers",
                                name: "Competitor Occupancy %",
                                yaxis: "y2",
                            },
                        ]}
                        layout={{
                            title: "Market Benchmarking",
                            xaxis: { title: "Competitor" },
                            yaxis: { title: "Avg Rate ($)" },
                            yaxis2: {
                                title: "Occupancy (%)",
                                overlaying: "y",
                                side: "right",
                            },
                        }}
                    />
                )}


                {/* Unit Explorer */}
                {activeTab === "units" && (
                    <div className="overflow-x-auto">
                        <table className="min-w-full border border-gray-300 dark:border-gray-700">
                            <thead className="bg-gray-200 dark:bg-gray-700">
                                <tr>
                                    <th className="px-4 py-2">Unit</th>
                                    <th className="px-4 py-2">Status</th>
                                    <th className="px-4 py-2">Rate</th>
                                    <th className="px-4 py-2">Lease Start</th>
                                    <th className="px-4 py-2">Lease End</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredData.map((d, i) => (
                                    <tr
                                        key={i}
                                        className="text-center hover:bg-gray-100 dark:hover:bg-gray-800"
                                    >
                                        <td>{d.unit_id}</td>
                                        <td>
                                            {d.occupancy_status === "occupied"
                                                ? "🟢 Occupied"
                                                : "🔴 Vacant"}
                                        </td>
                                        <td>${d.rate}</td>
                                        <td>{d.lease_start || "-"}</td>
                                        <td>{d.lease_end || "-"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}


                {/* Floor Plan */}
                {activeTab === "floorplan" && (
                    <div>
                        <Plot
                            data={[
                                {
                                    z: Array.from({ length: 10 }, (_, floor) =>
                                        Array.from({ length: 10 }, (_, col) => {
                                            const unitId = (floor + 1) * 100 + (col + 1);
                                            const unit = filteredData.find(
                                                (u) => parseInt(u.unit_id) === unitId
                                            );
                                            return unit
                                                ? unit.occupancy_status === "occupied"
                                                    ? 1
                                                    : 0
                                                : null;
                                        })
                                    ),
                                    type: "heatmap",
                                    colorscale: [
                                        [0, "red"],   // Vacant
                                        [1, "green"], // Occupied
                                    ],
                                    text: Array.from({ length: 10 }, (_, floor) =>
                                        Array.from({ length: 10 }, (_, col) => {
                                            const unitId = (floor + 1) * 100 + (col + 1);
                                            const unit = filteredData.find(
                                                (u) => parseInt(u.unit_id) === unitId
                                            );
                                            return unit
                                                ? `Unit ${unitId} | Floor ${floor + 1} | ${unit.occupancy_status}`
                                                : `Unit ${unitId} | Floor ${floor + 1} | N/A`;
                                        })
                                    ),
                                    hoverinfo: "text",
                                },
                            ]}
                            layout={{
                                title: "Floor Plan Occupancy",
                                xaxis: {
                                    title: "Unit ID",
                                    tickvals: Array.from({ length: 10 }, (_, i) => i),
                                    ticktext: Array.from({ length: 10 }, (_, i) => 100 + (i + 1)), // 101, 102...
                                },
                                yaxis: {
                                    title: "Floor",
                                    tickvals: Array.from({ length: 10 }, (_, i) => i),
                                    ticktext: Array.from({ length: 10 }, (_, i) => `Floor ${i + 1}`),
                                },
                            }}
                        />


                        {/* Legend */}
                        <div className="flex justify-center gap-6 mt-4">
                            <div className="flex items-center gap-2">
                                <span className="w-4 h-4 bg-green-500 rounded"></span>
                                <span className="text-sm text-gray-700 dark:text-gray-300">Occupied</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="w-4 h-4 bg-red-500 rounded"></span>
                                <span className="text-sm text-gray-700 dark:text-gray-300">Vacant</span>
                            </div>
                        </div>
                    </div>
                )}




                {/* Lease Expiry */}
                {activeTab === "expiry" && (
                    <Plot
                        data={[
                            {
                                x: Object.keys(expiryCounts),
                                y: Object.values(expiryCounts),
                                type: "bar",
                                marker: { color: "#f59e0b" },
                            },
                        ]}
                        layout={{
                            title: "Lease Expiry by Month",
                            xaxis: { title: "Month-Year" },
                            yaxis: { title: "Expiring Leases" },
                        }}
                    />
                )}
            </div>
        </Layout>
    );
}
