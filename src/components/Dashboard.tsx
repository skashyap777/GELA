import React, { useState, useEffect } from 'react';
import { DashboardLayout, DashboardWidget, WidgetType } from '../types/dashboard';
import { getDashboardLayouts } from '../services/dashboardService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion } from 'framer-motion';
import {
  Grid3X3,
  LayoutDashboard,
  Settings,
  Plus,
  X,
  Sun,
  Moon,
  Bell,
  TrendingUp,
  Calendar,
  Users,
  MessageCircle
} from 'lucide-react';

interface DashboardProps {
  user: {
    userId: string;
    username: string;
    displayName: string;
    avatar: string;
  };
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [layouts, setLayouts] = useState<DashboardLayout[]>([]);
  const [currentLayout, setCurrentLayout] = useState<DashboardLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [compactMode, setCompactMode] = useState(false);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const layoutsData = await getDashboardLayouts();
        setLayouts(layoutsData);

        // Set the default layout or the first one
        const defaultLayout = layoutsData.find(l => l.isDefault) || layoutsData[0];
        if (defaultLayout) {
          setCurrentLayout(defaultLayout);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const renderWidget = (widget: DashboardWidget) => {
    switch (widget.type) {
      case 'profile-summary':
        return (
          <div className="p-4">
            <div className="flex items-center space-x-4">
              <img
                src={user.avatar}
                alt={user.displayName}
                className="w-15 h-15 rounded-full border-2 border-primary"
              />
              <div>
                <h3 className="font-bold text-white">{user.displayName}</h3>
                <p className="text-sm text-neutral-400">@{user.username}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-primary font-bold">42</p>
                <p className="text-xs text-neutral-400">Posts</p>
              </div>
              <div>
                <p className="text-primary font-bold">128</p>
                <p className="text-xs text-neutral-400">Followers</p>
              </div>
              <div>
                <p className="text-primary font-bold">89</p>
                <p className="text-xs text-neutral-400">Following</p>
              </div>
            </div>
          </div>
        );
      
      case 'recent-posts':
        return (
          <div className="p-4">
            <h3 className="font-bold text-white mb-3">Recent Posts</h3>
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="flex items-start space-x-3 p-2 bg-black/20 rounded">
                  <div className="bg-primary/10 p-2 rounded-lg">
                    <MessageCircle className="text-primary" size={16} />
                  </div>
                  <div>
                    <p className="text-sm text-white">New JavaScript Framework Released</p>
                    <p className="text-xs text-neutral-400">2 hours ago</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      
      case 'community-feed':
        return (
          <div className="p-4">
            <h3 className="font-bold text-white mb-3">Communities</h3>
            <div className="space-y-3">
              {['Tech Enthusiasts', 'Food Lovers', 'Startup Network'].map((comm, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 bg-black/20 rounded">
                  <div className="flex items-center space-x-2">
                    <div className="bg-primary/10 p-2 rounded-lg">
                      <Users className="text-primary" size={16} />
                    </div>
                    <span className="text-sm text-white">{comm}</span>
                  </div>
                  <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full">New</span>
                </div>
              ))}
            </div>
          </div>
        );
      
      case 'notifications':
        return (
          <div className="p-4">
            <h3 className="font-bold text-white mb-3">Notifications</h3>
            <div className="space-y-3">
              {[1, 2].map((item) => (
                <div key={item} className="flex items-start space-x-3 p-2 bg-black/20 rounded">
                  <div className="bg-primary/10 p-2 rounded-lg">
                    <Bell className="text-primary" size={16} />
                  </div>
                  <div>
                    <p className="text-sm text-white">New comment on your post</p>
                    <p className="text-xs text-neutral-400">5 mins ago</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      
      case 'upcoming-events':
        return (
          <div className="p-4">
            <h3 className="font-bold text-white mb-3">Upcoming Events</h3>
            <div className="space-y-3">
              {[1, 2].map((item) => (
                <div key={item} className="flex items-start space-x-3 p-2 bg-black/20 rounded">
                  <div className="bg-primary/10 p-2 rounded-lg">
                    <Calendar className="text-primary" size={16} />
                  </div>
                  <div>
                    <p className="text-sm text-white">Tech Meetup</p>
                    <p className="text-xs text-neutral-400">Feb 20, 6:00 PM</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      
      case 'stats-overview':
        return (
          <div className="p-4">
            <h3 className="font-bold text-white mb-3">Stats Overview</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="bg-primary/10 p-3 rounded-lg inline-block">
                  <TrendingUp className="text-primary" size={24} />
                </div>
                <p className="text-lg font-bold text-white mt-2">+12%</p>
                <p className="text-xs text-neutral-400">Growth</p>
              </div>
              <div className="text-center">
                <div className="bg-primary/10 p-3 rounded-lg inline-block">
                  <Users className="text-primary" size={24} />
                </div>
                <p className="text-lg font-bold text-white mt-2">128</p>
                <p className="text-xs text-neutral-400">New Followers</p>
              </div>
            </div>
          </div>
        );
      
      default:
        return <div className="p-4 text-center text-neutral-400">Widget not implemented</div>;
    }
  };

  if (loading || !currentLayout) {
    return <LoadingWrapper loading={true} />;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <div className="flex space-x-3">
          <AnimatedButton 
            variant="ghost" 
            size="sm"
            onClick={() => setCompactMode(!compactMode)}
          >
            {compactMode ? 'Expand' : 'Compact'}
          </AnimatedButton>
          <AnimatedButton 
            variant="ghost" 
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
          >
            <Settings size={16} />
          </AnimatedButton>
          <button 
            onClick={onLogout}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Dashboard Layout Selector */}
      <div className="mb-6">
        <div className="flex space-x-2 overflow-x-auto pb-2">
          {layouts.map(layout => (
            <button
              key={layout.id}
              className={`px-4 py-2 rounded-lg whitespace-nowrap ${
                currentLayout.id === layout.id 
                  ? 'bg-primary text-purple-900' 
                  : 'bg-neutral-800 text-white hover:bg-neutral-700'
              }`}
              onClick={() => setCurrentLayout(layout)}
            >
              {layout.name}
            </button>
          ))}
          <AnimatedButton variant="ghost" size="sm">
            <Plus size={16} />
          </AnimatedButton>
        </div>
      </div>

      {/* Dashboard Grid */}
      <div className={`grid gap-4 ${
        compactMode 
          ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' 
          : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      }`}>
        {currentLayout.widgets.map(widget => (
          <motion.div
            key={widget.id}
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${compactMode ? 'h-40' : 'h-48'} flex flex-col`}
          >
            <div className="flex justify-between items-center mb-2 px-2">
              <h3 className="text-sm font-semibold text-white">{widget.title}</h3>
              <button className="text-neutral-500 hover:text-white">
                <X size={16} />
              </button>
            </div>
            <AnimatedCard className="flex-1 overflow-hidden">
              {renderWidget(widget)}
            </AnimatedCard>
          </motion.div>
        ))}
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <motion.div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <AnimatedCard className="w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Dashboard Settings</h2>
              <button 
                className="text-neutral-500 hover:text-white"
                onClick={() => setShowSettings(false)}
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-2">Layout</label>
                <div className="flex space-x-2">
                  <button className="flex-1 flex items-center justify-center p-2 bg-neutral-800 rounded border border-cyan-500/30">
                    <Grid3X3 size={16} />
                  </button>
                  <button className="flex-1 flex items-center justify-center p-2 bg-neutral-800 rounded border border-cyan-500/30">
                    <LayoutDashboard size={16} />
                  </button>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-white mb-2">Theme</label>
                <div className="flex space-x-2">
                  <button className="flex-1 flex items-center justify-center p-2 bg-neutral-800 rounded border border-cyan-500/30">
                    <Sun size={16} className="mr-2" />
                    Light
                  </button>
                  <button className="flex-1 flex items-center justify-center p-2 bg-neutral-800 rounded border border-cyan-500/30">
                    <Moon size={16} className="mr-2" />
                    Dark
                  </button>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-white">Show Notifications</span>
                <div className="relative inline-block w-12 h-6">
                  <input 
                    type="checkbox" 
                    className="opacity-0 w-0 h-0 peer"
                    defaultChecked={true}
                  />
                  <span className="absolute cursor-pointer top-0 left-0 right-0 bottom-0 bg-neutral-700 rounded-full transition peer-checked:bg-primary">
                    <span className="absolute h-4 w-4 bg-white rounded-full left-1 top-1 transition-transform peer-checked:transform peer-checked:translate-x-6"></span>
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-white">Auto Refresh</span>
                <div className="relative inline-block w-12 h-6">
                  <input 
                    type="checkbox" 
                    className="opacity-0 w-0 h-0 peer"
                    defaultChecked={true}
                  />
                  <span className="absolute cursor-pointer top-0 left-0 right-0 bottom-0 bg-neutral-700 rounded-full transition peer-checked:bg-primary">
                    <span className="absolute h-4 w-4 bg-white rounded-full left-1 top-1 transition-transform peer-checked:transform peer-checked:translate-x-6"></span>
                  </span>
                </div>
              </div>
            </div>
            
            <div className="mt-6 flex justify-end space-x-3">
              <AnimatedButton variant="ghost" onClick={() => setShowSettings(false)}>
                Close
              </AnimatedButton>
              <AnimatedButton variant="primary">
                Save Settings
              </AnimatedButton>
            </div>
          </AnimatedCard>
        </motion.div>
      )}
    </div>
  );
};

export default Dashboard;