"use client";

import {
  Briefcase,
  Car,
  Coffee,
  Coins,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  ShoppingCart,
  Car,
  Home,
  Zap,
  ShoppingBag,
  Film,
  HeartPulse,
  Plane,
  GraduationCap,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Coffee,
  Smartphone,
  Wallet,
  Coins,
};

interface CategoryIconProps {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}

export function CategoryIcon({ name, className = "h-4 w-4", style }: CategoryIconProps) {
  const Icon = ICON_MAP[name] ?? Wallet;
  return <Icon className={className} style={style} aria-hidden="true" />;
}
