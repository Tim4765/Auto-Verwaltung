import { useState } from "react";
import { format, addDays, subDays } from "date-fns";
import { de } from "date-fns/locale";
import { useGetDashboard } from "@workspace/api-client-react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  
  // Format date to YYYY-MM-DD for the API
  const dateStr = format(selectedDate, "yyyy-MM-dd");
  
  const { data: dashboard, isLoading } = useGetDashboard({ date: dateStr });

  const handlePrevDay = () => setSelectedDate(prev => subDays(prev, 1));
  const handleNextDay = () => setSelectedDate(prev => addDays(prev, 1));
  const handleToday = () => setSelectedDate(new Date());

  const hours = Array.from({ length: 24 }).map((_, i) => i);
  
  // Only show 6:00 to 23:00 to save space, unless there's a booking outside these hours
  // Let's stick to 6 to 22 for family friendliness
  const displayHours = Array.from({ length: 17 }).map((_, i) => i + 6);

  return (
    <div className="flex flex-col gap-6 pb-20">
      <header className="flex flex-col gap-2 pt-4">
        <h1 className="text-4xl font-black text-foreground tracking-tight">Zeitplan</h1>
        <p className="text-muted-foreground text-lg">Wer hat wann welches Auto?</p>
      </header>

      <div className="bg-card border-2 rounded-3xl p-4 sm:p-6 shadow-sm flex flex-col gap-6">
        {/* Date Navigation */}
        <div className="flex items-center justify-between bg-muted/30 p-2 rounded-2xl border">
          <Button variant="ghost" size="icon" onClick={handlePrevDay} className="rounded-xl h-12 w-12 shrink-0">
            <ChevronLeft className="w-6 h-6" />
          </Button>
          
          <div className="flex flex-col items-center justify-center text-center px-2">
            <div className="font-bold text-lg">{format(selectedDate, "EEEE", { locale: de })}</div>
            <div className="text-sm text-muted-foreground font-medium">{format(selectedDate, "d. MMMM yyyy", { locale: de })}</div>
          </div>
          
          <Button variant="ghost" size="icon" onClick={handleNextDay} className="rounded-xl h-12 w-12 shrink-0">
            <ChevronRight className="w-6 h-6" />
          </Button>
        </div>

        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={handleToday} className="rounded-full font-bold px-6 border-dashed">
            <CalendarIcon className="w-4 h-4 mr-2" /> Heute
          </Button>
        </div>

        {/* Timeline */}
        {isLoading ? (
          <div className="flex justify-center items-center py-16">
            <Loader2 className="w-10 h-10 animate-spin text-primary/50" />
          </div>
        ) : !dashboard?.cars || dashboard.cars.length === 0 ? (
          <div className="text-center py-12 px-6 bg-muted/30 rounded-3xl border-2 border-dashed border-muted">
            <p className="text-muted-foreground text-lg font-medium">Noch keine Autos vorhanden.</p>
          </div>
        ) : (
          <div className="relative mt-4 overflow-x-auto pb-4 scrollbar-hide">
            <div className="min-w-[600px]">
              {/* Hours Header */}
              <div className="flex ml-24 sm:ml-32 mb-2 relative">
                {displayHours.map((hour) => (
                  <div key={hour} className="flex-1 flex justify-center relative">
                    <span className="text-[10px] sm:text-xs font-bold text-muted-foreground/70 absolute -translate-x-1/2">{hour}:00</span>
                    <div className="absolute top-6 bottom-[-500px] w-px bg-border/40 z-0 pointer-events-none" />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-6 mt-8">
                {dashboard.cars.map((carTimeline) => (
                  <div key={carTimeline.car.id} className="flex items-center gap-4 relative z-10">
                    {/* Car Info */}
                    <div className="w-20 sm:w-28 shrink-0 flex flex-col items-end text-right">
                      <span className="font-bold text-sm sm:text-base leading-tight">{carTimeline.car.name}</span>
                      <div className="w-3 h-3 rounded-full mt-1" style={{ backgroundColor: carTimeline.car.color }} />
                    </div>

                    {/* Timeline Track */}
                    <div className="flex-1 h-14 sm:h-16 bg-muted/20 rounded-2xl relative border overflow-hidden">
                      {carTimeline.bookings.map((booking) => {
                        // Calculate position and width based on hours
                        const startHour = Math.max(6, booking.startHour); // Cap at display start
                        const endHour = Math.min(23, booking.endHour); // Cap at display end
                        
                        // If outside display range entirely, don't show
                        if (endHour <= 6 || startHour >= 23) return null;

                        const startPercentage = ((startHour - 6) / 17) * 100;
                        const widthPercentage = ((endHour - startHour) / 17) * 100;

                        return (
                          <div 
                            key={booking.id}
                            className="absolute top-1 bottom-1 rounded-xl shadow-sm border flex items-center justify-center px-2 overflow-hidden hover-elevate transition-transform"
                            style={{ 
                              left: `${startPercentage}%`, 
                              width: `${widthPercentage}%`,
                              backgroundColor: `${carTimeline.car.color}20`, // 20% opacity
                              borderColor: carTimeline.car.color,
                              color: carTimeline.car.color
                            }}
                            title={`${booking.userName} (${format(new Date(booking.startDateTime), "HH:mm")} - ${format(new Date(booking.endDateTime), "HH:mm")})`}
                          >
                            <span className="text-xs sm:text-sm font-bold truncate mix-blend-multiply opacity-80" style={{ color: carTimeline.car.color }}>
                              {booking.userName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
