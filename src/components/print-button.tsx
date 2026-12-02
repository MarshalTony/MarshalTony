"use client";
import { Printer } from "lucide-react";
import { Button } from "./ui/button";

/** Prints the current page (menus and buttons marked no-print are left out). */
export function PrintButton({ label = "Print" }: { label?: string }) {
  return <Button type="button" variant="outline" onClick={() => window.print()} className="no-print"><Printer />{label}</Button>;
}
