import { useState } from "react";
import { Link } from "wouter";
import { useListCars } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { Badge } from "@/components/ui/badge";
import { Calendar, Car, Clock, Loader2, User, Plus } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { CarForm } from "@/components/car-form";

export default function Home() {
  const [userName, setUserName] = useLocalStorage<string>("familyCarUserName", "");
  const { data: cars, isLoading } = useListCars();
  const [isFormOpen, setIsFormOpen] = useState(false);

  return (
    <div className="flex flex-col gap-8 pb-20">
      <header className="flex flex-col gap-2 pt-4">
        <h1 className="text-4xl font-black text-foreground tracking-tight">Familienauto</h1>
        <p className="text-muted-foreground text-lg">Wer fährt wann womit?</p>
      </header>

      <div className="bg-primary/5 border border-primary/20 rounded-3xl p-6 shadow-sm">
        <Label htmlFor="userName" className="text-base font-bold mb-2 block text-primary-foreground dark:text-primary">
          Wie heißt du?
        </Label>
        <Input
          id="userName"
          placeholder="Dein Name..."
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          className="bg-background border-primary/20 text-lg h-14 rounded-xl shadow-sm focus-visible:ring-primary"
        />
      </div>

      <main className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            Unsere Autos
          </h2>
          {cars && cars.length > 0 && (
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button size="icon" variant="outline" className="rounded-full h-10 w-10 border-dashed">
                  <Plus className="w-5 h-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] w-[95vw] rounded-3xl">
                <DialogHeader>
                  <DialogTitle className="text-2xl">Neues Auto</DialogTitle>
                  <DialogDescription>
                    Füge ein weiteres Fahrzeug hinzu.
                  </DialogDescription>
                </DialogHeader>
                <CarForm onSuccess={() => setIsFormOpen(false)} onCancel={() => setIsFormOpen(false)} />
              </DialogContent>
            </Dialog>
          )}
        </div>
        
        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="w-10 h-10 animate-spin text-primary/50" />
          </div>
        ) : cars?.length === 0 ? (
          <div className="text-center py-12 px-6 bg-muted/30 rounded-3xl border-2 border-dashed border-muted flex flex-col items-center gap-6">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
              <Car className="w-10 h-10 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-bold mb-2">Noch kein Auto hinzugefügt</h3>
              <p className="text-muted-foreground">Leg jetzt einfach los, damit ihr die Autos verwalten könnt!</p>
            </div>
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="h-14 rounded-xl px-8 text-lg font-bold shadow-lg hover-elevate">
                  <Plus className="w-5 h-5 mr-2" /> Auto hinzufügen
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] w-[95vw] rounded-3xl">
                <DialogHeader>
                  <DialogTitle className="text-2xl">Neues Auto</DialogTitle>
                  <DialogDescription>
                    Füge ein Fahrzeug für die Familie hinzu.
                  </DialogDescription>
                </DialogHeader>
                <CarForm onSuccess={() => setIsFormOpen(false)} onCancel={() => setIsFormOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {cars?.map((car) => (
              <Link key={car.id} href={`/car/${car.id}`} className="block">
                <Card className="hover-elevate transition-all border-muted/50 overflow-hidden group rounded-3xl border-2 shadow-sm bg-card/50 backdrop-blur-sm">
                  <div className="h-3 w-full" style={{ backgroundColor: car.color }} />
                  <CardHeader className="pb-3 pt-5">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <CardTitle className="text-2xl font-bold group-hover:text-primary transition-colors">{car.name}</CardTitle>
                        <CardDescription className="text-base mt-1">{car.description}</CardDescription>
                      </div>
                      {car.isAvailable ? (
                        <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300 dark:bg-green-950/50 dark:text-green-400 dark:border-green-900 px-3 py-1 text-sm font-bold shadow-sm shrink-0">
                          Frei
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/50 dark:text-orange-400 dark:border-orange-900 px-3 py-1 text-sm font-bold shadow-sm shrink-0">
                          Unterwegs
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="pb-5">
                    <div className="flex flex-col gap-3 text-sm">
                      {car.currentUser ? (
                        <div className="flex items-center gap-3 text-orange-800 dark:text-orange-300 font-bold bg-orange-100/50 dark:bg-orange-950/30 p-3 rounded-xl border border-orange-200/50 dark:border-orange-900/50">
                          <User className="w-5 h-5" />
                          <span className="text-base">Wird gerade von <span className="underline decoration-orange-300 underline-offset-2">{car.currentUser}</span> genutzt</span>
                        </div>
                      ) : car.nextBookingStart ? (
                        <div className="flex items-center gap-3 text-muted-foreground font-medium p-2">
                          <Calendar className="w-5 h-5" />
                          <span className="text-base">
                            Reserviert am {format(new Date(car.nextBookingStart), "EEEE, d. MMMM, HH:mm", { locale: de })} Uhr
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 text-muted-foreground font-medium p-2 opacity-70">
                          <Clock className="w-5 h-5" />
                          <span className="text-base">Aktuell keine anstehenden Buchungen</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
