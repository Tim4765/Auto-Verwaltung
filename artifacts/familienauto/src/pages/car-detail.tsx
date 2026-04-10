import { useState } from "react";
import { Link, useParams } from "wouter";
import { useListCars, useListCarBookings, getListCarBookingsQueryKey, useDeleteBooking } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { BookingForm } from "@/components/booking-form";
import { ArrowLeft, Calendar, Car, Clock, Plus, Trash2, User } from "lucide-react";
import { format, isPast, isWithinInterval } from "date-fns";
import { de } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

export default function CarDetail() {
  const params = useParams();
  const carId = parseInt(params.carId || "0", 10);
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);

  const { data: cars } = useListCars();
  const car = cars?.find(c => c.id === carId);

  const { data: bookings, isLoading: isLoadingBookings } = useListCarBookings(carId, {
    query: { enabled: !!carId, queryKey: getListCarBookingsQueryKey(carId) }
  });

  const deleteBooking = useDeleteBooking();

  const handleDelete = (id: number) => {
    if (confirm("Buchung wirklich löschen?")) {
      deleteBooking.mutate(
        { bookingId: id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListCarBookingsQueryKey(carId) });
            queryClient.invalidateQueries({ queryKey: ["/api/cars"] });
          }
        }
      );
    }
  };

  if (!car) {
    return (
      <div className="min-h-[100dvh] p-6 text-center flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Auto nicht gefunden.</p>
        <Link href="/">
          <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" /> Zurück</Button>
        </Link>
      </div>
    );
  }

  const sortedBookings = bookings?.sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()) || [];
  const upcomingBookings = sortedBookings.filter(b => !isPast(new Date(b.endDateTime)));
  
  const now = new Date();
  const currentBooking = sortedBookings.find(b => isWithinInterval(now, { start: new Date(b.startDateTime), end: new Date(b.endDateTime) }));

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-background flex flex-col relative pb-24">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b p-4 flex items-center gap-4">
        <Link href="/">
          <Button variant="ghost" size="icon" className="shrink-0 rounded-full h-10 w-10">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-foreground leading-tight">{car.name}</h1>
          <p className="text-xs text-muted-foreground">{car.description}</p>
        </div>
      </header>

      <div className="h-1.5 w-full" style={{ backgroundColor: car.color }} />

      <main className="p-4 md:p-6 flex flex-col gap-6">
        {car.currentUser && (
          <div className="bg-orange-100 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900 rounded-xl p-4 flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
            <div className="bg-orange-200 dark:bg-orange-900 p-2 rounded-full shrink-0">
              <Car className="w-5 h-5 text-orange-700 dark:text-orange-300" />
            </div>
            <div>
              <h3 className="font-semibold text-orange-900 dark:text-orange-100">Wird gerade genutzt</h3>
              <p className="text-orange-800 dark:text-orange-200/80 text-sm">
                von {car.currentUser}
                {currentBooking && ` (bis ${format(new Date(currentBooking.endDateTime), "HH:mm", { locale: de })} Uhr)`}
              </p>
            </div>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Buchungen
            </h2>
          </div>

          {isLoadingBookings ? (
            <div className="text-center py-8 text-muted-foreground">Lädt...</div>
          ) : upcomingBookings.length === 0 ? (
            <div className="text-center py-12 bg-muted/30 rounded-xl border border-dashed border-muted-foreground/20 flex flex-col items-center gap-2">
              <div className="bg-muted p-3 rounded-full mb-2">
                <Calendar className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">Keine anstehenden Buchungen.</p>
              <p className="text-sm text-muted-foreground/70">Das Auto ist komplett frei.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingBookings.map((booking) => {
                const startDate = new Date(booking.startDateTime);
                const endDate = new Date(booking.endDateTime);
                const isCurrent = isWithinInterval(now, { start: startDate, end: endDate });
                
                return (
                  <Card key={booking.id} className={`overflow-hidden transition-all ${isCurrent ? 'border-orange-300 bg-orange-50/30 dark:border-orange-800 dark:bg-orange-950/10' : 'border-muted-foreground/15'}`}>
                    <div className="flex">
                      <div className={`w-1.5 shrink-0 ${isCurrent ? 'bg-orange-400' : 'bg-primary'}`} />
                      <div className="p-3.5 flex-1 flex justify-between items-center">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-foreground">{booking.userName}</span>
                            {booking.isRecurring && (
                              <Badge variant="secondary" className="text-[10px] h-5 px-1.5 bg-secondary text-secondary-foreground">Wöchentlich</Badge>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground flex flex-col gap-0.5">
                            <span className="font-medium text-foreground/80">{format(startDate, "E, d. MMM", { locale: de })}</span>
                            <span>{format(startDate, "HH:mm")} – {format(endDate, "HH:mm")} Uhr</span>
                          </div>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(booking.id)}
                          disabled={deleteBooking.isPending}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/90 backdrop-blur-md border-t border-muted-foreground/10 z-20 flex justify-center">
        <div className="w-full max-w-md">
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button className="w-full h-14 text-lg font-semibold shadow-lg hover-elevate rounded-xl" size="lg">
                <Plus className="w-5 h-5 mr-2" /> Buchen
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] w-[95vw] rounded-2xl p-0 overflow-hidden">
              <div className="h-2 w-full" style={{ backgroundColor: car.color }} />
              <div className="p-6">
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-2xl">Auto buchen</DialogTitle>
                  <DialogDescription>
                    Buche {car.name} für deine nächste Fahrt.
                  </DialogDescription>
                </DialogHeader>
                <BookingForm 
                  carId={carId} 
                  onSuccess={() => setIsFormOpen(false)} 
                  onCancel={() => setIsFormOpen(false)}
                />
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
