import { google } from 'googleapis';
import { GoogleCalendarEvent, ApiResponse } from '../types';
import { supabase } from '../config/supabase';

export class GoogleCalendarService {
  private auth: any;
  private calendar: any;

  constructor() {
    const clientId = process.env.GOOGLE_CLIENT_ID!;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET!;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI!;

    if (!clientId || !clientSecret || !redirectUri) {
      throw new Error('Missing Google Calendar environment variables');
    }

    this.auth = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    this.calendar = google.calendar({ version: 'v3', auth: this.auth });
  }

  /**
   * Get authorization URL for OAuth2
   */
  getAuthUrl(): string {
    const scopes = [
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/calendar.events'
    ];

    return this.auth.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code: string): Promise<{ access_token: string; refresh_token?: string }> {
    try {
      const { tokens } = await this.auth.getToken(code);
      return tokens;
    } catch (error) {
      throw new Error(`Failed to get tokens: ${error}`);
    }
  }

  /**
   * Set credentials for a specific user
   */
  setCredentials(accessToken: string, refreshToken?: string): void {
    this.auth.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken
    });
  }

  /**
   * Check calendar availability for a time range
   */
  async checkAvailability(
    calendarId: string,
    startTime: string,
    endTime: string,
    timezone: string = 'America/Sao_Paulo'
  ): Promise<ApiResponse> {
    try {
      const response = await this.calendar.freebusy.query({
        requestBody: {
          timeMin: startTime,
          timeMax: endTime,
          timeZone: timezone,
          items: [{ id: calendarId }]
        }
      });

      const busy = response.data.calendars[calendarId].busy;
      
      return {
        success: true,
        data: {
          isAvailable: busy.length === 0,
          busySlots: busy,
          startTime,
          endTime
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to check availability'
      };
    }
  }

  /**
   * Create calendar event
   */
  async createEvent(
    calendarId: string,
    event: GoogleCalendarEvent,
    timezone: string = 'America/Sao_Paulo'
  ): Promise<ApiResponse> {
    try {
      const response = await this.calendar.events.insert({
        calendarId,
        requestBody: {
          ...event,
          start: {
            ...event.start,
            timeZone: timezone
          },
          end: {
            ...event.end,
            timeZone: timezone
          }
        }
      });

      return {
        success: true,
        data: {
          eventId: response.data.id,
          event: response.data
        },
        message: 'Event created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create event'
      };
    }
  }

  /**
   * Update calendar event
   */
  async updateEvent(
    calendarId: string,
    eventId: string,
    event: Partial<GoogleCalendarEvent>,
    timezone: string = 'America/Sao_Paulo'
  ): Promise<ApiResponse> {
    try {
      const response = await this.calendar.events.update({
        calendarId,
        eventId,
        requestBody: {
          ...event,
          start: event.start ? {
            ...event.start,
            timeZone: timezone
          } : undefined,
          end: event.end ? {
            ...event.end,
            timeZone: timezone
          } : undefined
        }
      });

      return {
        success: true,
        data: {
          eventId: response.data.id,
          event: response.data
        },
        message: 'Event updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update event'
      };
    }
  }

  /**
   * Delete calendar event
   */
  async deleteEvent(calendarId: string, eventId: string): Promise<ApiResponse> {
    try {
      await this.calendar.events.delete({
        calendarId,
        eventId
      });

      return {
        success: true,
        message: 'Event deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete event'
      };
    }
  }

  /**
   * Get available time slots for a date range
   */
  async getAvailableSlots(
    calendarId: string,
    startDate: string,
    endDate: string,
    workingHours: any,
    timezone: string = 'America/Sao_Paulo'
  ): Promise<ApiResponse> {
    try {
      // Get busy times for the date range
      const response = await this.calendar.freebusy.query({
        requestBody: {
          timeMin: startDate,
          timeMax: endDate,
          timeZone: timezone,
          items: [{ id: calendarId }]
        }
      });

      const busy = response.data.calendars[calendarId].busy;
      
      // Generate available slots based on working hours
      const availableSlots = this.generateAvailableSlots(
        startDate,
        endDate,
        workingHours,
        busy,
        timezone
      );

      return {
        success: true,
        data: availableSlots
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get available slots'
      };
    }
  }

  /**
   * Generate available time slots
   */
  private generateAvailableSlots(
    startDate: string,
    endDate: string,
    workingHours: any,
    busy: any[],
    timezone: string
  ): Array<{ start: string; end: string; isAvailable: boolean }> {
    const slots: Array<{ start: string; end: string; isAvailable: boolean }> = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Generate slots for each day in the range
    for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
      const dayName = this.getDayName(date.getDay());
      const dayWorkingHours = workingHours[dayName];
      
      if (!dayWorkingHours) continue;
      
      // Generate slots for each working hour period
      for (const period of dayWorkingHours) {
        const periodStart = new Date(date);
        const [startHour, startMinute] = period.start.split(':').map(Number);
        periodStart.setHours(startHour, startMinute, 0, 0);
        
        const periodEnd = new Date(date);
        const [endHour, endMinute] = period.end.split(':').map(Number);
        periodEnd.setHours(endHour, endMinute, 0, 0);
        
        // Generate 30-minute slots
        for (let slotStart = new Date(periodStart); slotStart < periodEnd; slotStart.setMinutes(slotStart.getMinutes() + 30)) {
          const slotEnd = new Date(slotStart);
          slotEnd.setMinutes(slotEnd.getMinutes() + 30);
          
          // Check if slot conflicts with busy times
          const isAvailable = !this.isSlotBusy(slotStart, slotEnd, busy);
          
          slots.push({
            start: slotStart.toISOString(),
            end: slotEnd.toISOString(),
            isAvailable
          });
        }
      }
    }
    
    return slots;
  }

  /**
   * Check if a time slot conflicts with busy times
   */
  private isSlotBusy(slotStart: Date, slotEnd: Date, busy: any[]): boolean {
    return busy.some(busySlot => {
      const busyStart = new Date(busySlot.start);
      const busyEnd = new Date(busySlot.end);
      
      // Check for overlap
      return slotStart < busyEnd && slotEnd > busyStart;
    });
  }

  /**
   * Get day name from day number
   */
  private getDayName(dayNumber: number): string {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[dayNumber];
  }

  /**
   * Get calendar events for a date range
   */
  async getEvents(
    calendarId: string,
    startDate: string,
    endDate: string,
    timezone: string = 'America/Sao_Paulo'
  ): Promise<ApiResponse> {
    try {
      const response = await this.calendar.events.list({
        calendarId,
        timeMin: startDate,
        timeMax: endDate,
        timeZone: timezone,
        singleEvents: true,
        orderBy: 'startTime'
      });

      return {
        success: true,
        data: response.data.items || []
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get events'
      };
    }
  }

  /**
   * Sync calendar with database appointments
   */
  async syncWithDatabase(tenantId: string): Promise<ApiResponse> {
    try {
      // Get all appointments for the tenant
      const { data: appointments } = await supabase
        .from('agendamentos')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'confirmado');

      if (!appointments) {
        return {
          success: true,
          message: 'No appointments to sync'
        };
      }

      let syncedCount = 0;
      let errorCount = 0;

      for (const appointment of appointments) {
        try {
          // Get professional calendar ID
          const { data: professional } = await supabase
            .from('profissionais')
            .select('calendar_id')
            .eq('id', appointment.profissional_id)
            .single();

          if (!professional?.calendar_id) continue;

          // Check if event already exists in calendar
          if (appointment.google_event_id) {
            // Update existing event
            await this.updateEvent(
              professional.calendar_id,
              appointment.google_event_id,
              {
                summary: `Agendamento - ${appointment.id}`,
                description: `Cliente: ${appointment.cliente_id}\nServiço: ${appointment.servico_id}`,
                start: { dateTime: appointment.start_iso },
                end: { dateTime: appointment.end_iso }
              }
            );
          } else {
            // Create new event
            const result = await this.createEvent(
              professional.calendar_id,
              {
                summary: `Agendamento - ${appointment.id}`,
                description: `Cliente: ${appointment.cliente_id}\nServiço: ${appointment.servico_id}`,
                start: { dateTime: appointment.start_iso },
                end: { dateTime: appointment.end_iso }
              }
            );

            if (result.success && result.data?.eventId) {
              // Update appointment with Google event ID
              await supabase
                .from('agendamentos')
                .update({ google_event_id: result.data.eventId })
                .eq('id', appointment.id);
            }
          }

          syncedCount++;
        } catch (error) {
          console.error(`Error syncing appointment ${appointment.id}:`, error);
          errorCount++;
        }
      }

      return {
        success: true,
        data: {
          syncedCount,
          errorCount,
          totalCount: appointments.length
        },
        message: `Sync completed: ${syncedCount} synced, ${errorCount} errors`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to sync with database'
      };
    }
  }
}
