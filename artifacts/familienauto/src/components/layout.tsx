import { Link, useLocation } from "wouter";
import { Car, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background pb-[80px] md:pb-0 md:pl-[80px]">
      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border flex items-center justify-around h-[72px] md:hidden px-4 shadow-[0_-4px_24px_rgba(0,0,0,0.05)] rounded-t-3xl">
        <Link href="/" className={cn(
          "flex flex-col items-center justify-center w-full h-full gap-1 transition-colors",
          location === "/" ? "text-primary" : "text-muted-foreground hover:text-foreground"
        )}>
          <div className={cn("p-2 rounded-full transition-colors", location === "/" && "bg-primary/10")}>
            <Car className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold tracking-wide">Autos</span>
        </Link>
        <Link href="/dashboard" className={cn(
          "flex flex-col items-center justify-center w-full h-full gap-1 transition-colors",
          location === "/dashboard" ? "text-primary" : "text-muted-foreground hover:text-foreground"
        )}>
          <div className={cn("p-2 rounded-full transition-colors", location === "/dashboard" && "bg-primary/10")}>
            <Calendar className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold tracking-wide">Zeitplan</span>
        </Link>
      </nav>

      {/* Desktop Sidebar Nav */}
      <nav className="hidden md:flex fixed top-0 bottom-0 left-0 w-[80px] bg-card border-r border-border flex-col items-center py-8 gap-8 shadow-[4px_0_24px_rgba(0,0,0,0.05)]">
        <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center text-primary-foreground shadow-lg">
          <Car className="w-6 h-6" />
        </div>
        <div className="flex flex-col gap-4 w-full px-4 mt-8">
          <Link href="/" className={cn(
            "flex flex-col items-center justify-center p-3 rounded-2xl gap-2 transition-colors group",
            location === "/" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}>
            <Car className="w-6 h-6 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-wide">Autos</span>
          </Link>
          <Link href="/dashboard" className={cn(
            "flex flex-col items-center justify-center p-3 rounded-2xl gap-2 transition-colors group",
            location === "/dashboard" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}>
            <Calendar className="w-6 h-6 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold tracking-wide">Zeitplan</span>
          </Link>
        </div>
      </nav>

      <main className="flex-1 max-w-3xl mx-auto w-full p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
