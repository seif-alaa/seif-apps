import { createElement } from "react";
import { AlertCircle, ArrowRight, Check, CheckCircle2, ChevronRight, Info, LayoutGrid, type LucideIcon, Menu, ShieldCheck, TriangleAlert, User, UserX, X } from "lucide-react";

// Size and stroke come from .icon in the brand CSS.
const wrap = (Icon: LucideIcon, flip = false) => function BrandIcon({ size }: { size?: "sm" | "lg" }) {
  return createElement(Icon, { "aria-hidden": true, className: ["icon", size && `icon--${size}`, flip && "icon--flip"].filter(Boolean).join(" ") });
};
export const ErrorIcon = wrap(AlertCircle), WarningIcon = wrap(TriangleAlert), SuccessIcon = wrap(CheckCircle2), InfoIcon = wrap(Info),
  CheckIcon = wrap(Check), CloseIcon = wrap(X), MenuIcon = wrap(Menu), UserIcon = wrap(User), UserXIcon = wrap(UserX),
  GridIcon = wrap(LayoutGrid), ShieldIcon = wrap(ShieldCheck), ArrowIcon = wrap(ArrowRight, true), ChevronIcon = wrap(ChevronRight, true);
