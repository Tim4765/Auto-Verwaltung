import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useCreateBooking, getListCarBookingsQueryKey, getListCarsQueryKey, getGetDashboardQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  userName: z.string().min(2, "Bitte gib deinen Namen an"),
  startDateTime: z.string().min(1, "Wann fährst du los?"),
  endDateTime: z.string().min(1, "Wann bist du zurück?"),
  isRecurring: z.boolean().default(false),
  recurringDayOfWeek: z.number().nullable().optional()
}).refine((data) => {
  const start = new Date(data.startDateTime);
  const end = new Date(data.endDateTime);
  return start < end;
}, {
  message: "Du musst zurück sein, bevor du losfährst? 🤔",
  path: ["endDateTime"]
}).refine((data) => {
  if (data.isRecurring && data.recurringDayOfWeek === null) {
    return false;
  }
  return true;
}, {
  message: "Bitte wähle einen Tag für die Wiederholung aus.",
  path: ["recurringDayOfWeek"]
});

type FormValues = z.infer<typeof formSchema>;

const DAYS_OF_WEEK = [
  { value: 1, label: "Mo" },
  { value: 2, label: "Di" },
  { value: 3, label: "Mi" },
  { value: 4, label: "Do" },
  { value: 5, label: "Fr" },
  { value: 6, label: "Sa" },
  { value: 0, label: "So" },
];

const getLocalISOString = (date: Date) => {
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
};

export function BookingForm({ carId, onSuccess, onCancel }: { carId: number, onSuccess: () => void, onCancel: () => void }) {
  const [storedName, setStoredName] = useLocalStorage<string>("familyCarUserName", "");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createBooking = useCreateBooking();

  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  
  now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15);
  now.setSeconds(0);
  oneHourLater.setMinutes(Math.ceil(oneHourLater.getMinutes() / 15) * 15);
  oneHourLater.setSeconds(0);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      userName: storedName || "",
      startDateTime: getLocalISOString(now),
      endDateTime: getLocalISOString(oneHourLater),
      isRecurring: false,
      recurringDayOfWeek: null
    },
  });

  const watchIsRecurring = form.watch("isRecurring");

  const onSubmit = (data: FormValues) => {
    if (data.userName !== storedName) {
      setStoredName(data.userName);
    }

    const start = new Date(data.startDateTime).toISOString();
    const end = new Date(data.endDateTime).toISOString();

    createBooking.mutate({
      carId,
      data: {
        userName: data.userName,
        startDateTime: start,
        endDateTime: end,
        isRecurring: data.isRecurring,
        recurringDayOfWeek: data.recurringDayOfWeek
      }
    }, {
      onSuccess: () => {
        toast({
          title: "Gebucht!",
          description: "Gute Fahrt! 🚗💨",
        });
        queryClient.invalidateQueries({ queryKey: getListCarBookingsQueryKey(carId) });
        queryClient.invalidateQueries({ queryKey: getListCarsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        onSuccess();
      },
      onError: (error) => {
        toast({
          title: "Oh je",
          description: error.error || "Das hat leider nicht geklappt. Ist das Auto da schon weg?",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="userName"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-base font-semibold">Wer fährt?</FormLabel>
              <FormControl>
                <Input placeholder="Dein Name" {...field} className="h-12 text-lg rounded-xl bg-muted/50" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDateTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-semibold">Von</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} className="h-12 rounded-xl bg-muted/50" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endDateTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-semibold">Bis</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} className="h-12 rounded-xl bg-muted/50" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="bg-muted/30 p-4 rounded-2xl border border-muted/50 space-y-4">
          <FormField
            control={form.control}
            name="isRecurring"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between space-y-0">
                <div className="space-y-0.5">
                  <FormLabel className="text-base font-semibold">Wöchentlich wiederholen?</FormLabel>
                  <p className="text-xs text-muted-foreground">Für regelmäßige Termine</p>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          {watchIsRecurring && (
            <FormField
              control={form.control}
              name="recurringDayOfWeek"
              render={({ field }) => (
                <FormItem className="animate-in slide-in-from-top-2 fade-in duration-200 pt-2">
                  <FormLabel className="text-sm font-semibold">An welchem Tag?</FormLabel>
                  <FormControl>
                    <ToggleGroup 
                      type="single" 
                      value={field.value !== null ? field.value.toString() : ""}
                      onValueChange={(val) => {
                        if (val) field.onChange(parseInt(val, 10));
                      }}
                      className="justify-between bg-background p-1.5 rounded-xl border shadow-sm"
                    >
                      {DAYS_OF_WEEK.map((day) => (
                        <ToggleGroupItem 
                          key={day.value} 
                          value={day.value.toString()} 
                          className="rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground font-bold h-10 flex-1"
                        >
                          {day.label}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" className="w-full h-14 rounded-xl font-bold" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button type="submit" className="w-full h-14 rounded-xl font-bold text-lg shadow-md hover-elevate" disabled={createBooking.isPending}>
            {createBooking.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : "Jetzt buchen"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
