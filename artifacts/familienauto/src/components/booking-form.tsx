import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useCreateBooking, getListCarBookingsQueryKey, getListCarsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { isBefore, parseISO } from "date-fns";

const formSchema = z.object({
  userName: z.string().min(2, "Bitte gib deinen Namen ein"),
  startDateTime: z.string().min(1, "Bitte wähle ein Startdatum"),
  endDateTime: z.string().min(1, "Bitte wähle ein Enddatum"),
  isRecurring: z.boolean().default(false),
  recurringDayOfWeek: z.number().nullable().optional()
}).refine((data) => {
  const start = new Date(data.startDateTime);
  const end = new Date(data.endDateTime);
  return start < end;
}, {
  message: "Endzeit muss nach der Startzeit liegen",
  path: ["endDateTime"]
}).refine((data) => {
  if (data.isRecurring && data.recurringDayOfWeek === null) {
    return false;
  }
  return true;
}, {
  message: "Bitte wähle einen Wochentag",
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

// Helper to format date for datetime-local input
const getLocalISOString = (date: Date) => {
  const tzOffset = date.getTimezoneOffset() * 60000;
  const localISOTime = new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  return localISOTime;
};

export function BookingForm({ carId, onSuccess, onCancel }: { carId: number, onSuccess: () => void, onCancel: () => void }) {
  const [storedName] = useLocalStorage<string>("familyCarUserName", "");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createBooking = useCreateBooking();

  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  
  // Round up to nearest 15 mins for cleaner default values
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
    // Ensure dates are valid full ISO strings
    const start = new Date(data.startDateTime).toISOString();
    const end = new Date(data.endDateTime).toISOString();

    createBooking.mutate({
      params: { carId },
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
          description: "Deine Fahrt wurde eingetragen.",
        });
        queryClient.invalidateQueries({ queryKey: getListCarBookingsQueryKey(carId) });
        queryClient.invalidateQueries({ queryKey: getListCarsQueryKey() });
        onSuccess();
      },
      onError: (error) => {
        toast({
          title: "Fehler beim Buchen",
          description: error.error || "Es gab ein Problem. Vielleicht ist das Auto schon belegt?",
          variant: "destructive"
        });
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <FormField
          control={form.control}
          name="userName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Dein Name</FormLabel>
              <FormControl>
                <Input placeholder="Name eingeben" {...field} className="bg-muted/50" />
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
                <FormLabel>Von</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} className="bg-muted/50" />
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
                <FormLabel>Bis</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} className="bg-muted/50" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isRecurring"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 bg-muted/20">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Wöchentlich wiederholen</FormLabel>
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
              <FormItem className="animate-in slide-in-from-top-2 fade-in duration-200">
                <FormLabel>An welchem Wochentag?</FormLabel>
                <FormControl>
                  <ToggleGroup 
                    type="single" 
                    value={field.value !== null ? field.value.toString() : ""}
                    onValueChange={(val) => {
                      if (val) field.onChange(parseInt(val, 10));
                    }}
                    className="justify-between bg-muted/30 p-1 rounded-lg border"
                  >
                    {DAYS_OF_WEEK.map((day) => (
                      <ToggleGroupItem 
                        key={day.value} 
                        value={day.value.toString()} 
                        className="rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-10 w-10 p-0"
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

        <div className="flex gap-3 pt-4">
          <Button type="button" variant="outline" className="w-full" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button type="submit" className="w-full" disabled={createBooking.isPending}>
            {createBooking.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Buchen
          </Button>
        </div>
      </form>
    </Form>
  );
}
