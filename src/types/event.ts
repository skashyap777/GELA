// src/types/event.ts
export interface Event {
  id: string;
  title: string;
  description: string;
  startDate: Date;
  endDate: Date;
  location?: {
    name: string;
    address: string;
    lat: number;
    lng: number;
  };
  organizer: {
    id: string;
    name: string;
    avatar: string;
  };
  attendees: number;
  maxAttendees?: number;
  tags: string[];
  isOnline: boolean;
  isFree: boolean;
  price?: number;
  registrationUrl?: string;
  createdAt: Date;
  updatedAt: Date;
  isAttending: boolean;
  isInterested: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  location?: string;
  description?: string;
  color?: string;
}