import { useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { useListCars, useListCarBookings, getListCarBookingsQueryKey, useDeleteBooking, useDeleteCar, getListCarsQueryKey, getGetDashboardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { BookingForm } from "@/components/booking-form";
import { CarForm } from "@/components/car-form";
import { ArrowLeft, Calendar, Car, Clock, Plus, Trash2, User, Settings, Edit, AlertTriangle } from "lucide-react";
import { format, isPast, isWithinInterval } from "date-fns";
import { de } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";

export default function CarDetail() {
  const params = useParams();
  const carId = parseInt(params.carId || "0", 10);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const { data: cars } = useListCars();
  const car = cars?.find(c => c.id === carId);

  const { data: bookings, isLoading: isLoadingBookings } = useListCarBookings(carId, {
    query: { enabled: !!carId, queryKey: getListCarBookingsQueryKey(carId) }
  });

  const deleteBooking = useDeleteBooking();
  const deleteCar = useDeleteCar();

  const handleDeleteBooking = (id: number) => {
    if (confirm("Möchtest du diese Buchung wirklich löschen?")) {
      deleteBooking.mutate(
        { bookingId: id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListCarBookingsQueryKey(carId) });
            queryClient.invalidateQueries({ queryKey: getListCarsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
            toast({ title: "Gelöscht", description: "Die Buchung wurde storniert." });
          }
        }
      );
    }
  };

  const handleDeleteCar = () => {
    if (confirm("Ganz sicher? Das Auto und alle Buchungen werden gelöscht. Das kann nicht rückgängig gemacht werden!")) {
      deleteCar.mutate(
        { carId },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListCarsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
            toast({ title: "Tschüss!", description: "Das Auto wurde gelöscht." });
            setLocation("/");
          }
        }
      );
    }
  };

  if (!car) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6">
        <p className="text-xl text-muted-foreground font-medium">Auto nicht gefunden.</p>
        <Link href="/">
          <Button variant="outline" size="lg" className="rounded-xl h-14 px-8 font-bold"><ArrowLeft className="w-5 h-5 mr-2" /> Zurück zur Übersicht</Button>
        </Link>
      </div>
    );
  }

  const sortedBookings = bookings?.sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime()) || [];
  const upcomingBookings = sortedBookings.filter(b => !isPast(new Date(b.endDateTime)));
  
  const now = new Date();
  const currentBooking = sortedBookings.find(b => isWithinInterval(now, { start: new Date(b.startDateTime), end: new Date(b.endDateTime) }));

  return (
    <div className="flex flex-col gap-6 pb-24 relative">
      <header className="flex items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button variant="outline" size="icon" className="shrink-0 rounded-full h-12 w-12 border-dashed hover:bg-muted">
              <ArrowLeft className="w-6 h-6 text-foreground" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-black text-foreground leading-tight flex items-center gap-3">
              {car.name}
              <div className="w-4 h-4 rounded-full shadow-sm" style={{ backgroundColor: car.color }} />
            </h1>
            {car.description && <p className="text-muted-foreground font-medium">{car.description}</p>}
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full h-12 w-12 hover:bg-muted shrink-0">
              <Settings className="w-6 h-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2">
            <DropdownMenuLabel className="font-bold">Auto verwalten</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="p-3 text-base rounded-xl font-medium cursor-pointer">
              <Edit className="w-5 h-5 mr-3" /> Auto bearbeiten
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleDeleteCar} className="p-3 text-base rounded-xl font-medium text-destructive focus:text-destructive cursor-pointer focus:bg-destructive/10">
              <Trash2 className="w-5 h-5 mr-3" /> Auto löschen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Edit Car Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px] w-[95vw] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl">Auto bearbeiten</DialogTitle>
            <DialogDescription>
              Passe die Details für {car.name} an.
            </DialogDescription>
          </DialogHeader>
          <CarForm 
            carId={car.id} 
            initialData={{ name: car.name, description: car.description, color: car.color }}
            onSuccess={() => setIsEditOpen(false)} 
            onCancel={() => setIsEditOpen(false)} 
          />
        </DialogContent>
      </Dialog>

      <main className="flex flex-col gap-8 mt-2">
        {car.currentUser && (
          <div className="bg-orange-100 dark:bg-orange-950/40 border-2 border-orange-200 dark:border-orange-900/50 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm animate-in fade-in slide-in-from-top-4">
            <div className="bg-orange-200 dark:bg-orange-900 p-4 rounded-full shrink-0 self-start">
              <Car className="w-8 h-8 text-orange-700 dark:text-orange-300" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-xl text-orange-900 dark:text-orange-100 mb-1">Wird gerade genutzt</h3>
              <p className="text-orange-800 dark:text-orange-200 text-lg">
                von <span className="font-bold underline decoration-orange-300 underline-offset-4">{car.currentUser}</span>
                {currentBooking && ` (bis ${format(new Date(currentBooking.endDateTime), "HH:mm", { locale: de })} Uhr)`}
              </p>
            </div>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-3">
              <Calendar className="w-6 h-6 text-primary" />
              Anstehende Fahrten
            </h2>
          </div>

          {isLoadingBookings ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
            </div>
          ) : upcomingBookings.length === 0 ? (
            <div className="text-center py-16 px-6 bg-muted/30 rounded-3xl border-2 border-dashed border-muted flex flex-col items-center gap-4">
              <div className="bg-background p-4 rounded-full shadow-sm mb-2">
                <Calendar className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-bold">Noch keine Buchungen</h3>
              <p className="text-muted-foreground text-lg">Alles frei! Schnapp dir das Auto, wenn du es brauchst.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {upcomingBookings.map((booking) => {
                const startDate = new Date(booking.startDateTime);
                const endDate = new Date(booking.endDateTime);
                const isCurrent = isWithinInterval(now, { start: startDate, end: endDate });
                
                return (
                  <Card key={booking.id} className={`overflow-hidden transition-all rounded-3xl border-2 shadow-sm ${isCurrent ? 'border-orange-300 bg-orange-50/50 dark:border-orange-800 dark:bg-orange-950/20' : 'border-muted/50 bg-card/50 backdrop-blur-sm'}`}>
                    <div className="flex h-full">
                      <div className={`w-3 shrink-0 ${isCurrent ? 'bg-orange-400' : ''}`} style={!isCurrent ? { backgroundColor: car.color } : {}} />
                      <div className="p-5 flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <span className="font-bold text-lg text-foreground">{booking.userName}</span>
                            {booking.isRecurring && (
                              <Badge variant="secondary" className="px-2.5 py-1 text-xs font-bold bg-secondary text-secondary-foreground rounded-lg">Wöchentlich</Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-muted-foreground font-medium">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4" />
                              <span>{format(startDate, "EEEE, d. MMMM", { locale: de })}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4" />
                              <span>{format(startDate, "HH:mm")} – {format(endDate, "HH:mm")} Uhr</span>
                            </div>
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="rounded-full h-12 w-12 text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30 shrink-0 self-end sm:self-auto border-dashed"
                          onClick={() => handleDeleteBooking(booking.id)}
                          disabled={deleteBooking.isPending}
                          title="Buchung löschen"
                        >
                          <Trash2 className="w-5 h-5" />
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

      <div className="fixed bottom-[80px] md:bottom-6 left-0 right-0 px-4 md:pl-[80px] z-20 flex justify-center pointer-events-none">
        <div className="w-full max-w-3xl flex justify-end md:justify-center pointer-events-auto relative">
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button className="h-16 px-8 rounded-full text-xl font-bold shadow-[0_8px_30px_rgba(0,0,0,0.12)] hover-elevate absolute right-4 md:static" size="lg">
                <Plus className="w-6 h-6 mr-2" /> Auto buchen
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] w-[95vw] rounded-3xl p-0 overflow-hidden">
              <div className="h-3 w-full" style={{ backgroundColor: car.color }} />
              <div className="p-6">
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-2xl">Auto buchen</DialogTitle>
                  <DialogDescription>
                    Trag dich für <span className="font-bold">{car.name}</span> ein.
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
