// src/components/EventsCalendar.tsx
import React, { useState, useEffect } from 'react';
import { Event } from '../types/event';
import { getEvents, registerForEvent, unregisterFromEvent, markEventAsInterested, removeEventInterest } from '../services/eventService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Calendar as CalendarIcon, 
  MapPin, 
  Clock, 
  Users, 
  Tag,
  Star,
  X,
  Plus,
  Filter
} from 'lucide-react';

interface EventsCalendarProps {
  userId: string;
}

const EventsCalendar: React.FC<EventsCalendarProps> = ({ userId }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    attending: false,
    interested: false,
    search: ''
  });

  useEffect(() => {
    fetchEvents();
  }, [filters]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const eventData = await getEvents({
        attending: filters.attending ? true : undefined,
        search: filters.search
      });
      setEvents(eventData);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterToggle = async (event: Event) => {
    try {
      if (event.isAttending) {
        await unregisterFromEvent(event.id, userId);
        setEvents(prev => 
          prev.map(e => 
            e.id === event.id ? { ...e, isAttending: false, attendees: e.attendees - 1 } : e
          )
        );
      } else {
        await registerForEvent(event.id, userId);
        setEvents(prev => 
          prev.map(e => 
            e.id === event.id ? { ...e, isAttending: true, attendees: e.attendees + 1 } : e
          )
        );
      }
    } catch (error) {
      console.error('Error toggling registration:', error);
    }
  };

  const handleInterestToggle = async (event: Event) => {
    try {
      if (event.isInterested) {
        await removeEventInterest(event.id, userId);
        setEvents(prev => 
          prev.map(e => 
            e.id === event.id ? { ...e, isInterested: false } : e
          )
        );
      } else {
        await markEventAsInterested(event.id, userId);
        setEvents(prev => 
          prev.map(e => 
            e.id === event.id ? { ...e, isInterested: true } : e
          )
        );
      }
    } catch (error) {
      console.error('Error toggling interest:', error);
    }
  };

  const formatDateRange = (start: Date, end: Date) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    
    if (startDate.toDateString() === endDate.toDateString()) {
      // Same day
      return `${startDate.toLocaleDateString()} • ${startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      // Different days
      return `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`;
    }
  };

  if (loading) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={4} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-white flex items-center">
          <CalendarIcon className="mr-2" size={24} />
          Events Calendar
        </h2>
        <div className="flex space-x-3">
          <AnimatedButton 
            variant="ghost" 
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={16} />
          </AnimatedButton>
          <AnimatedButton variant="primary" size="sm">
            <Plus size={16} className="mr-1" />
            Create Event
          </AnimatedButton>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <AnimatedCard className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-white mb-1">Search</label>
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({...filters, search: e.target.value})}
                className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                placeholder="Search events..."
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-white mb-1">Attending</label>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={filters.attending}
                  onChange={(e) => setFilters({...filters, attending: e.target.checked})}
                  className="mr-2"
                />
                <span>Show only events I'm attending</span>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-white mb-1">Interest</label>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={filters.interested}
                  onChange={(e) => setFilters({...filters, interested: e.target.checked})}
                  className="mr-2"
                />
                <span>Show only events I'm interested in</span>
              </div>
            </div>
          </div>
        </AnimatedCard>
      )}

      {/* Events List */}
      <div className="space-y-4">
        {events.length === 0 ? (
          <div className="text-center py-12">
            <CalendarIcon className="mx-auto text-neutral-600 mb-2" size={48} />
            <p className="text-neutral-400">No events found</p>
            <p className="text-sm text-neutral-500 mt-1">
              {filters.search ? 'Try adjusting your search' : 'Check back later for upcoming events'}
            </p>
          </div>
        ) : (
          <AnimatePresence>
            {events.map(event => (
              <motion.div
                key={event.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="cursor-pointer"
                onClick={() => setSelectedEvent(event)}
              >
                <AnimatedCard className="p-4 hover:bg-primary/5 transition-colors">
                  <div className="flex">
                    <div className="mr-4 text-center">
                      <div className="text-primary font-bold text-lg">
                        {event.startDate.getDate()}
                      </div>
                      <div className="text-xs text-neutral-400 uppercase">
                        {event.startDate.toLocaleString('default', { month: 'short' })}
                      </div>
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex justify-between">
                        <h3 className="font-bold text-white text-lg">{event.title}</h3>
                        <div className="flex space-x-2">
                          <AnimatedButton
                            variant={event.isInterested ? 'primary' : 'outline'}
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInterestToggle(event);
                            }}
                          >
                            <Star size={14} className={event.isInterested ? 'fill-current' : ''} />
                          </AnimatedButton>
                        </div>
                      </div>
                      
                      <p className="text-neutral-300 mt-1">{event.description}</p>
                      
                      <div className="flex flex-wrap items-center mt-3 gap-4 text-sm">
                        <div className="flex items-center text-neutral-400">
                          <Clock size={14} className="mr-1" />
                          {formatDateRange(event.startDate, event.endDate)}
                        </div>
                        
                        {!event.isOnline && event.location && (
                          <div className="flex items-center text-neutral-400">
                            <MapPin size={14} className="mr-1" />
                            {event.location.name}
                          </div>
                        )}
                        
                        <div className="flex items-center text-neutral-400">
                          <Users size={14} className="mr-1" />
                          {event.attendees} attending
                          {event.maxAttendees && ` / ${event.maxAttendees}`}
                        </div>
                        
                        {event.price !== undefined && (
                          <div className="text-primary font-medium">
                            ₹{event.price}{event.isFree ? ' (Free)' : ''}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex flex-wrap gap-2 mt-3">
                        {event.tags.map((tag, index) => (
                          <span 
                            key={index} 
                            className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full flex items-center"
                          >
                            <Tag size={12} className="mr-1" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-4 flex justify-end">
                    <AnimatedButton
                      variant={event.isAttending ? 'outline' : 'primary'}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRegisterToggle(event);
                      }}
                    >
                      {event.isAttending ? 'Registered' : 'Register'}
                    </AnimatedButton>
                  </div>
                </AnimatedCard>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <motion.div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => setSelectedEvent(null)}
        >
          <motion.div 
            className="relative bg-black border border-cyan-500/30 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="absolute top-4 right-4 text-neutral-400 hover:text-white z-10"
              onClick={() => setSelectedEvent(null)}
            >
              <X size={20} />
            </button>
            
            <div className="p-6 pt-8">
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-2xl font-bold text-white">{selectedEvent.title}</h2>
                <AnimatedButton
                  variant={selectedEvent.isAttending ? 'outline' : 'primary'}
                  onClick={() => handleRegisterToggle(selectedEvent)}
                >
                  {selectedEvent.isAttending ? 'Registered' : 'Register Now'}
                </AnimatedButton>
              </div>
              
              <div className="flex items-center text-neutral-400 mb-4">
                <Clock size={16} className="mr-2" />
                {formatDateRange(selectedEvent.startDate, selectedEvent.endDate)}
              </div>
              
              {!selectedEvent.isOnline && selectedEvent.location && (
                <div className="flex items-center text-neutral-400 mb-6">
                  <MapPin size={16} className="mr-2" />
                  {selectedEvent.location.name}, {selectedEvent.location.address}
                </div>
              )}
              
              <p className="text-neutral-300 mb-6">{selectedEvent.description}</p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-black/30 p-4 rounded-lg">
                  <h3 className="font-bold text-white mb-2">Organizer</h3>
                  <div className="flex items-center">
                    <img
                      src={selectedEvent.organizer.avatar}
                      alt={selectedEvent.organizer.name}
                      className="w-10 h-10 rounded-full mr-3"
                    />
                    <span className="text-white">{selectedEvent.organizer.name}</span>
                  </div>
                </div>
                
                <div className="bg-black/30 p-4 rounded-lg">
                  <h3 className="font-bold text-white mb-2">Attendance</h3>
                  <div className="flex items-center">
                    <Users className="text-primary mr-2" size={20} />
                    <span className="text-white">{selectedEvent.attendees} registered</span>
                    {selectedEvent.maxAttendees && (
                      <span className="text-neutral-400 ml-2">/ {selectedEvent.maxAttendees} max</span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="mb-6">
                <h3 className="font-bold text-white mb-2">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedEvent.tags.map((tag, index) => (
                    <span 
                      key={index} 
                      className="px-3 py-1 bg-primary/10 text-primary rounded-full"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
              
              <div className="flex space-x-3">
                <AnimatedButton
                  variant={selectedEvent.isInterested ? 'primary' : 'outline'}
                  onClick={() => handleInterestToggle(selectedEvent)}
                >
                  <Star size={16} className={selectedEvent.isInterested ? 'fill-current mr-1' : 'mr-1'} />
                  {selectedEvent.isInterested ? 'Interested' : 'Add to Interests'}
                </AnimatedButton>
                
                <AnimatedButton variant="ghost">
                  Share
                </AnimatedButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default EventsCalendar;