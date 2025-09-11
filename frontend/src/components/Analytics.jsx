import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  AreaChart, Area
} from 'recharts';
import {
  TrendingUp, TrendingDown, Users, Calendar, Clock,
  Award, AlertTriangle, CheckCircle, XCircle, 
  BarChart3, PieChartIcon, Activity, Target
} from 'lucide-react';

const Analytics = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [selectedView, setSelectedView] = useState('overview');
  const [selectedCourse, setSelectedCourse] = useState(null);

  useEffect(() => {
    fetchAnalytics();
  }, [user]);

  const fetchAnalytics = async () => {
    try {
      let endpoint = '';
      
      if (user.role === 'student') {
        endpoint = `/analytics/student/${user.id}`;
      } else if (user.role === 'faculty') {
        // For faculty, we'll need to fetch class-wise data
        endpoint = `/analytics/student/${user.id}`; // Placeholder
      } else if (user.role === 'admin') {
        endpoint = `/analytics/college/1`;
      }

      const response = await axios.get(endpoint);
      setAnalyticsData(response.data);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  // Color schemes for charts
  const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
  const GRADIENT_COLORS = {
    primary: ['#4F46E5', '#818CF8'],
    success: ['#10B981', '#6EE7B7'],
    warning: ['#F59E0B', '#FCD34D'],
    danger: ['#EF4444', '#FCA5A5']
  };

  // Helper function to determine status color
  const getStatusColor = (percentage) => {
    if (percentage >= 75) return '#10B981';
    if (percentage >= 50) return '#F59E0B';
    return '#EF4444';
  };

  // Student Analytics View
  const StudentAnalytics = ({ data }) => {
    const { overallStats, monthlyTrend, recentAttendance, summary } = data;

    // Prepare data for pie chart
    const pieData = overallStats?.map(course => ({
      name: course.code,
      value: parseFloat(course.attendance_percentage),
      attended: parseInt(course.attended_classes),
      total: parseInt(course.total_classes)
    })) || [];

    // Prepare data for line chart
    const trendData = monthlyTrend?.map(month => ({
      month: month.month,
      attendance: month.attended_classes,
      total: month.total_classes,
      percentage: month.total_classes > 0 
        ? Math.round((month.attended_classes / month.total_classes) * 100)
        : 0
    })) || [];

    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Overall Attendance</p>
                <p className="text-3xl font-bold text-gray-900">{summary?.averageAttendance || 0}%</p>
                <p className="text-xs text-gray-500 mt-1">Across all courses</p>
              </div>
              <div className={`p-3 rounded-full ${summary?.averageAttendance >= 75 ? 'bg-green-100' : 'bg-yellow-100'}`}>
                {summary?.averageAttendance >= 75 ? 
                  <CheckCircle className="w-6 h-6 text-green-600" /> :
                  <AlertTriangle className="w-6 h-6 text-yellow-600" />
                }
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Courses</p>
                <p className="text-3xl font-bold text-gray-900">{summary?.totalCourses || 0}</p>
                <p className="text-xs text-gray-500 mt-1">Enrolled courses</p>
              </div>
              <div className="p-3 rounded-full bg-indigo-100">
                <Calendar className="w-6 h-6 text-indigo-600" />
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Best Performance</p>
                <p className="text-xl font-bold text-gray-900">
                  {overallStats?.[0]?.code || 'N/A'}
                </p>
                <p className="text-xs text-green-600 mt-1">
                  {overallStats?.[0]?.attendance_percentage || 0}% attendance
                </p>
              </div>
              <div className="p-3 rounded-full bg-purple-100">
                <Award className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Needs Attention</p>
                <p className="text-xl font-bold text-gray-900">
                  {overallStats?.find(c => parseFloat(c.attendance_percentage) < 75)?.code || 'None'}
                </p>
                <p className="text-xs text-red-600 mt-1">
                  Below 75% threshold
                </p>
              </div>
              <div className="p-3 rounded-full bg-red-100">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Course-wise Attendance Pie Chart */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-indigo-600" />
              Course-wise Attendance
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value, name, props) => [
                    `${value}% (${props.payload.attended}/${props.payload.total} classes)`,
                    'Attendance'
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Monthly Trend Line Chart */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-600" />
              Monthly Attendance Trend
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip 
                  formatter={(value, name) => {
                    if (name === 'Attendance %') return `${value}%`;
                    return value;
                  }}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="percentage" 
                  stroke="#4F46E5" 
                  strokeWidth={2}
                  name="Attendance %"
                  dot={{ fill: '#4F46E5' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Course Performance Bar Chart */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Course Performance Overview
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={overallStats}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="code" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar 
                dataKey="attendance_percentage" 
                name="Attendance %" 
                fill="#4F46E5"
                radius={[8, 8, 0, 0]}
              />
              <Bar 
                dataKey="total_classes" 
                name="Total Classes" 
                fill="#10B981"
                radius={[8, 8, 0, 0]}
              />
              <Bar 
                dataKey="attended_classes" 
                name="Attended" 
                fill="#F59E0B"
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Attendance Table */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            Recent Attendance Records
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b">
                  <th className="pb-3">Course</th>
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Time</th>
                  <th className="pb-3">Marked At</th>
                  <th className="pb-3">Distance</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentAttendance?.map((record, index) => (
                  <tr key={index}>
                    <td className="py-3">
                      <p className="font-medium text-gray-900">{record.course_name}</p>
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {record.start_time}
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {new Date(record.marked_at).toLocaleTimeString()}
                    </td>
                    <td className="py-3">
                      <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                        {record.distance_from_class || 0}m
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Admin Analytics View
  const AdminAnalytics = ({ data }) => {
    const { overview, courseStatistics, timePatterns, summary } = data;

    // Prepare data for radar chart
    const radarData = courseStatistics?.slice(0, 6).map(course => ({
      subject: course.course_code,
      attendance: parseFloat(course.attendance_rate),
      fullMark: 100
    })) || [];

    // Prepare data for area chart
    const timeData = timePatterns?.map(pattern => ({
      hour: `${pattern.hour}:00`,
      attendance: pattern.attendance_count,
      avgDistance: Math.round(pattern.avg_distance || 0)
    })) || [];

    return (
      <div className="space-y-6">
        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Students</p>
                <p className="text-3xl font-bold text-gray-900">{overview?.total_students || 0}</p>
              </div>
              <Users className="w-8 h-8 text-blue-600" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Faculty</p>
                <p className="text-3xl font-bold text-gray-900">{overview?.total_faculty || 0}</p>
              </div>
              <Users className="w-8 h-8 text-green-600" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Courses</p>
                <p className="text-3xl font-bold text-gray-900">{overview?.total_courses || 0}</p>
              </div>
              <Calendar className="w-8 h-8 text-purple-600" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Classes</p>
                <p className="text-3xl font-bold text-gray-900">{overview?.total_classes || 0}</p>
              </div>
              <Clock className="w-8 h-8 text-indigo-600" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg Attendance</p>
                <p className="text-3xl font-bold text-gray-900">{summary?.averageAttendanceRate || 0}%</p>
              </div>
              <Target className="w-8 h-8 text-yellow-600" />
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Course Performance Radar Chart */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Course Performance Radar</h3>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="subject" />
                <PolarRadiusAxis angle={90} domain={[0, 100]} />
                <Radar 
                  name="Attendance %" 
                  dataKey="attendance" 
                  stroke="#4F46E5" 
                  fill="#4F46E5" 
                  fillOpacity={0.6} 
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Time Pattern Area Chart */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Attendance by Time of Day</h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={timeData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" />
                <YAxis />
                <Tooltip />
                <Area 
                  type="monotone" 
                  dataKey="attendance" 
                  stroke="#10B981" 
                  fill="#10B981" 
                  fillOpacity={0.6}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Statistics Table */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Department-wise Statistics</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b">
                  <th className="pb-3">Course Code</th>
                  <th className="pb-3">Course Name</th>
                  <th className="pb-3">Total Classes</th>
                  <th className="pb-3">Enrolled Students</th>
                  <th className="pb-3">Attendance Rate</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {courseStatistics?.map((course, index) => (
                  <tr key={index}>
                    <td className="py-3">
                      <p className="font-medium text-gray-900">{course.course_code}</p>
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {course.course_name}
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {course.total_classes}
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      {course.enrolled_students}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-300"
                            style={{
                              width: `${course.attendance_rate}%`,
                              backgroundColor: getStatusColor(course.attendance_rate)
                            }}
                          />
                        </div>
                        <span className="text-sm font-medium text-gray-900">
                          {course.attendance_rate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        course.attendance_rate >= 75 
                          ? 'bg-green-100 text-green-800'
                          : course.attendance_rate >= 50
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {course.attendance_rate >= 75 ? 'Good' : course.attendance_rate >= 50 ? 'Average' : 'Poor'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="text-gray-600 mt-2">
            {user.role === 'student' && 'Track your attendance performance and trends'}
            {user.role === 'faculty' && 'Monitor class attendance and student engagement'}
            {user.role === 'admin' && 'College-wide attendance insights and statistics'}
          </p>
        </div>

        {/* View Selector for Faculty/Admin */}
        {(user.role === 'faculty' || user.role === 'admin') && (
          <div className="mb-6 flex gap-2">
            <button
              onClick={() => setSelectedView('overview')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                selectedView === 'overview'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setSelectedView('detailed')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                selectedView === 'detailed'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Detailed
            </button>
          </div>
        )}

        {/* Render appropriate view based on user role */}
        {user.role === 'student' && analyticsData && (
          <StudentAnalytics data={analyticsData} />
        )}
        
        {user.role === 'admin' && analyticsData && (
          <AdminAnalytics data={analyticsData} />
        )}
      </div>
    </div>
  );
};

export default Analytics;
