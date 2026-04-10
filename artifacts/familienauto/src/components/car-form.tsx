import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCreateCar, useUpdateCar, getListCarsQueryKey, getGetDashboardQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const PREDEFINED_COLORS = [
  { value: "#3b82f6", label: "Blau" },
  { value: "#ef4444", label: "Rot" },
  { value: "#22c55e", label: "Grün" },
  { value: "#eab308", label: "Gelb" },
  { value: "#f97316", label: "Orange" },
  { value: "#a855f7", label: "Lila" },
  { value: "#64748b", label: "Grau" },
  { value: "#0f172a", label: "Schwarz" },
];

const formSchema = z.object({
  name: z.string().min(2, "Wie heißt das gute Stück?"),
  description: z.string().optional(),
  color: z.string().min(1, "Bitte wähle eine Farbe")
});

type FormValues = z.infer<typeof formSchema>;

export function CarForm({ 
  carId, 
  initialData,
  onSuccess, 
  onCancel 
}: { 
  carId?: number;
  initialData?: { name: string; description: string; color: string; };
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createCar = useCreateCar();
  const updateCar = useUpdateCar();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData?.name || "",
      description: initialData?.description || "",
      color: initialData?.color || PREDEFINED_COLORS[0].value
    },
  });

  const isPending = createCar.isPending || updateCar.isPending;

  const onSubmit = (data: FormValues) => {
    const action = carId 
      ? updateCar.mutateAsync({ carId, data })
      : createCar.mutateAsync({ data });

    action.then(() => {
      toast({
        title: carId ? "Auto aktualisiert!" : "Auto hinzugefügt!",
        description: "Schick sieht's aus.",
      });
      queryClient.invalidateQueries({ queryKey: getListCarsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      onSuccess();
    }).catch((error) => {
      toast({
        title: "Ups",
        description: error.error || "Da ist was schiefgelaufen.",
        variant: "destructive"
      });
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-base font-semibold">Wie heißt das Auto?</FormLabel>
              <FormControl>
                <Input placeholder="z.B. Papas Kombi" {...field} className="h-12 text-lg rounded-xl bg-muted/50" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm font-semibold">Beschreibung (Optional)</FormLabel>
              <FormControl>
                <Textarea placeholder="z.B. Kennzeichen, Parkplatz..." {...field} className="rounded-xl bg-muted/50 resize-none" rows={3} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm font-semibold">Farbe</FormLabel>
              <FormControl>
                <div className="flex flex-wrap gap-3 p-3 bg-muted/30 rounded-2xl border">
                  {PREDEFINED_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      className={cn(
                        "w-10 h-10 rounded-full transition-all flex items-center justify-center border-2 border-transparent",
                        field.value === color.value ? "scale-110 shadow-md ring-2 ring-primary ring-offset-2 ring-offset-background" : "hover:scale-105"
                      )}
                      style={{ backgroundColor: color.value }}
                      onClick={() => field.onChange(color.value)}
                      title={color.label}
                    />
                  ))}
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" className="w-full h-14 rounded-xl font-bold" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button type="submit" className="w-full h-14 rounded-xl font-bold text-lg shadow-md hover-elevate" disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : "Speichern"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
