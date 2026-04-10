import { useState } from "react";
import { Link } from "wouter";
import { useListCars } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { Badge } from "@/components/ui/badge";
import { Calendar, Car, Clock, Loader2, User } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

export default function Home() {
  const [userName, setUserName] = useLocalStorage<string>("familyCarUserName", "");
  const { data: cars, isLoading } = useListCars();

  return (
    <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-background flex flex-col p-4 md:p-6 gap-6">
      <header className="flex flex-col gap-2 pt-4">
        <h1 className="text-3xl font-bold text-foreground">Familienauto</h1>
        <p className="text-muted-foreground text-sm">Übersicht und Buchung der gemeinsamen Autos.</p>
      </header>

      <div className="bg-card border rounded-xl p-4 shadow-sm">
        <Label htmlFor="userName" className="text-sm font-medium mb-1.5 block">
          Wer bist du?
        </Label>
        <Input
          id="userName"
          placeholder="Dein Name..."
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          className="bg-muted/50 border-muted-foreground/20 text-base"
        />
      </div>

      <main className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Car className="w-5 h-5 text-primary" /> 
          Unsere Autos
        </h2>
        
        {isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
          </div>
        ) : cars?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-xl border border-dashed">
            Keine Autos gefunden.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {cars?.map((car) => (
              <Link key={car.id} href={`/car/${car.id}`} className="block">
                <Card className="hover-elevate transition-all border-muted-foreground/15 overflow-hidden group">
                  <div className="h-2 w-full" style={{ backgroundColor: car.color }} />
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-xl group-hover:text-primary transition-colors">{car.name}</CardTitle>
                        <CardDescription>{car.description}</CardDescription>
                      </div>
                      {car.isAvailable ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400 dark:border-green-900">
                          Frei
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900">
                          Unterwegs
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col gap-2 text-sm">
                      {car.currentUser ? (
                        <div className="flex items-center gap-2 text-orange-700 dark:text-orange-400 font-medium bg-orange-50/50 dark:bg-orange-950/20 p-2 rounded-md">
                          <User className="w-4 h-4" />
                          <span>Genutzt von {car.currentUser}</span>
                        </div>
                      ) : car.nextBookingStart ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          <span>
                            Nächste Buchung: {format(new Date(car.nextBookingStart), "E, d. MMM HH:mm", { locale: de })}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          <span>Aktuell keine anstehenden Buchungen</span>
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
