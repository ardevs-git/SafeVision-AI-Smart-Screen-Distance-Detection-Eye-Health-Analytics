import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { Activity, Clock, AlertCircle, ShieldCheck } from 'lucide-react';

interface DashboardProps {
  sessions: any[];
  eyeHealthScore: number;
}

export default function Dashboard({ sessions, eyeHealthScore }: DashboardProps) {
  const chartData = sessions.map((s, i) => ({
    name: `S${i + 1}`,
    distance: s.avgDistance,
    warnings: s.warningCount,
    duration: s.duration,
  })).slice(-10);

  const riskDistribution = [
    { name: 'Safe', value: sessions.filter(s => s.riskLevel === 'Safe').length },
    { name: 'Moderate', value: sessions.filter(s => s.riskLevel === 'Moderate').length },
    { name: 'High Risk', value: sessions.filter(s => s.riskLevel === 'High Risk').length },
  ].filter(d => d.value > 0);

  const COLORS = ['#22c55e', '#eab308', '#ef4444'];

  const totalScreenTime = sessions.reduce((acc, s) => acc + (s.duration || 0), 0);
  const totalWarnings = sessions.reduce((acc, s) => acc + (s.warningCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          title="Eye Health Score"
          value={`${eyeHealthScore}/100`}
          icon={<ShieldCheck className="text-green-500" />}
          trend={eyeHealthScore > 80 ? 'Excellent' : 'Needs Attention'}
        />
        <StatCard
          title="Total Screen Time"
          value={`${Math.round(totalScreenTime)}m`}
          icon={<Clock className="text-blue-500" />}
        />
        <StatCard
          title="Total Warnings"
          value={totalWarnings.toString()}
          icon={<AlertCircle className="text-red-500" />}
        />
        <StatCard
          title="Avg. Distance"
          value={`${sessions.length > 0 ? Math.round(sessions.reduce((acc, s) => acc + s.avgDistance, 0) / sessions.length) : 0}cm`}
          icon={<Activity className="text-purple-500" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold mb-4 text-slate-800">Distance vs Warnings (Last 10 Sessions)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" orientation="left" stroke="#3b82f6" />
                <YAxis yAxisId="right" orientation="right" stroke="#ef4444" />
                <Tooltip />
                <Line yAxisId="left" type="monotone" dataKey="distance" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
                <Line yAxisId="right" type="monotone" dataKey="warnings" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-semibold mb-4 text-slate-800">Risk Level Distribution</h3>
          <div className="h-64 flex items-center justify-center">
            {riskDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskDistribution}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {riskDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-400 italic">No data yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, trend }: { title: string, value: string, icon: React.ReactNode, trend?: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between">
      <div className="flex justify-between items-start mb-4">
        <div className="p-2 bg-slate-50 rounded-lg">{icon}</div>
        {trend && <span className={`text-xs font-medium px-2 py-1 rounded-full ${trend === 'Excellent' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{trend}</span>}
      </div>
      <div>
        <p className="text-sm text-slate-500 font-medium">{title}</p>
        <h4 className="text-2xl font-bold text-slate-900">{value}</h4>
      </div>
    </div>
  );
}
