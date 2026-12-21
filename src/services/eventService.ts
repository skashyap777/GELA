// src/services/eventService.ts
import { Event } from '../types/event';

// Mock data for events
const mockEvents: Event[] = [
  {
    id: 'event1',
    title: 'Tech Meetup: React Workshop',
    description: 'Learn the latest features in React and best practices for building scalable applications.',
    startDate: new Date(new Date().setDate(new Date().getDate() + 3)), // 3 days from now
    endDate: new Date(new Date().setDate(new Date().getDate() + 3)),
    location: {
      name: 'Innovation Hub Guwahati',
      address: 'GS Road, Guwahati, Assam',
      lat: 26.1445,
      lng: 91.7362
    },
    organizer: {
      id: 'org1',
      name: 'Tech Community Guwahati',
      avatar: '/api/placeholder/50/50'
    },
    attendees: 42,
    maxAttendees: 50,
    tags: ['tech', 'react', 'workshop'],
    isOnline: false,
    isFree: true,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date(),
    isAttending: false,
    isInterested: true
  },
  {
    id: 'event2',
    title: 'Food Festival: Taste of Assam',
    description: 'Experience the authentic flavors of Assam with traditional dishes and cultural performances.',
    startDate: new Date(new Date().setDate(new Date().getDate() + 7)), // 7 days from now
    endDate: new Date(new Date().setDate(new Date().getDate() + 9)), // 3-day event
    location: {
      name: 'Riverside Ground',
      address: 'Beltola, Guwahati, Assam',
      lat: 26.1500,
      lng: 91.7500
    },
    organizer: {
      id: 'org2',
      name: 'Assam Tourism Board',
      avatar: '/api/placeholder/50/50'
    },
    attendees: 128,
    maxAttendees: 500,
    tags: ['food', 'culture', 'festival'],
    isOnline: false,
    isFree: false,
    price: 250,
    createdAt: new Date('2024-01-20'),
    updatedAt: new Date(),
    isAttending: true,
    isInterested: false
  },
  {
    id: 'event3',
    title: 'Startup Pitch Night',
    description: 'Watch innovative startups pitch their ideas to investors and industry experts.',
    startDate: new Date(new Date().setDate(new Date().getDate() + 10)),
    endDate: new Date(new Date().setDate(new Date().getDate() + 10)),
    location: {
      name: 'Business Incubator Center',
      address: 'IIT Guwahati Campus',
      lat: 26.1700,
      lng: 91.7600
    },
    organizer: {
      id: 'org3',
      name: 'Startup Assam',
      avatar: '/api/placeholder/50/50'
    },
    attendees: 24,
    maxAttendees: 100,
    tags: ['startup', 'pitch', 'business'],
    isOnline: false,
    isFree: true,
    createdAt: new Date('2024-01-25'),
    updatedAt: new Date(),
    isAttending: false,
    isInterested: false
  }
];

export const getEvents = async (filters?: { 
  startDate?: Date; 
  endDate?: Date; 
  tags?: string[]; 
  search?: string;
  attending?: boolean;
}): Promise<Event[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  let filtered = [...mockEvents];
  
  if (filters?.startDate) {
    filtered = filtered.filter(event => event.startDate >= filters.startDate!);
  }
  
  if (filters?.endDate) {
    filtered = filtered.filter(event => event.endDate <= filters.endDate!);
  }
  
  if (filters?.tags && filters.tags.length > 0) {
    filtered = filtered.filter(event => 
      filters.tags!.some(tag => event.tags.includes(tag))
    );
  }
  
  if (filters?.search) {
    const searchTerm = filters.search.toLowerCase();
    filtered = filtered.filter(event => 
      event.title.toLowerCase().includes(searchTerm) ||
      event.description.toLowerCase().includes(searchTerm) ||
      event.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    );
  }
  
  if (typeof filters?.attending === 'boolean') {
    filtered = filtered.filter(event => 
      filters.attending ? event.isAttending : !event.isAttending
    );
  }
  
  return filtered;
};

export const getEventById = async (id: string): Promise<Event> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const event = mockEvents.find(e => e.id === id);
  if (!event) {
    throw new Error('Event not found');
  }
  
  return event;
};

export const createEvent = async (eventData: Omit<Event, 'id' | 'attendees' | 'createdAt' | 'updatedAt' | 'isAttending' | 'isInterested'>): Promise<Event> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const newEvent: Event = {
    ...eventData,
    id: `event_${Date.now()}`,
    attendees: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    isAttending: false,
    isInterested: false
  };
  
  mockEvents.unshift(newEvent);
  
  return newEvent;
};

export const updateEvent = async (id: string, updates: Partial<Event>): Promise<Event> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const index = mockEvents.findIndex(e => e.id === id);
  if (index === -1) {
    throw new Error('Event not found');
  }
  
  mockEvents[index] = {
    ...mockEvents[index],
    ...updates,
    updatedAt: new Date()
  };
  
  return mockEvents[index];
};

export const deleteEvent = async (id: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const index = mockEvents.findIndex(e => e.id === id);
  if (index !== -1) {
    mockEvents.splice(index, 1);
  }
};

export const registerForEvent = async (eventId: string, userId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const event = mockEvents.find(e => e.id === eventId);
  if (event) {
    event.attendees += 1;
    event.isAttending = true;
  }
};

export const unregisterFromEvent = async (eventId: string, userId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const event = mockEvents.find(e => e.id === eventId);
  if (event) {
    event.attendees = Math.max(0, event.attendees - 1);
    event.isAttending = false;
  }
};

export const markEventAsInterested = async (eventId: string, userId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const event = mockEvents.find(e => e.id === eventId);
  if (event) {
    event.isInterested = true;
  }
};

export const removeEventInterest = async (eventId: string, userId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const event = mockEvents.find(e => e.id === eventId);
  if (event) {
    event.isInterested = false;
  }
};