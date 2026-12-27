import { createElement } from "react";
import { Wallet, Heart, House, ImageIcon, Package, Search, SlidersHorizontal, Tags, AlertCircle, ArrowRight, CalendarDays, Check, CheckCircle2, ChevronRight, ClipboardList, Factory, FileCheck, FileText, History, Info, LayoutGrid, type LucideIcon, Menu, ShieldCheck, Trash2, TriangleAlert, Upload, User, UserX, X, MessageSquare, Bell, Paperclip, Send, Ellipsis, Flag, Ban, FilePenLine } from "lucide-react";

// Size and stroke come from .icon in the brand CSS.
const wrap = (Icon: LucideIcon, flip = false) => function BrandIcon({ size }: { size?: "sm" | "lg" }) {
  return createElement(Icon, { "aria-hidden": true, className: ["icon", size && `icon--${size}`, flip && "icon--flip"].filter(Boolean).join(" ") });
};
export const ErrorIcon = wrap(AlertCircle), PlanIcon = wrap(Wallet), WarningIcon = wrap(TriangleAlert), SuccessIcon = wrap(CheckCircle2), InfoIcon = wrap(Info),
  CheckIcon = wrap(Check), CloseIcon = wrap(X), MenuIcon = wrap(Menu), UserIcon = wrap(User), UserXIcon = wrap(UserX),
  GridIcon = wrap(LayoutGrid), ShieldIcon = wrap(ShieldCheck), ArrowIcon = wrap(ArrowRight, true), ChevronIcon = wrap(ChevronRight, true),
  CalendarIcon = wrap(CalendarDays), ApplicationIcon = wrap(ClipboardList), FactoryIcon = wrap(Factory), ChangeIcon = wrap(FileCheck), FileIcon = wrap(FileText),
  HistoryIcon = wrap(History), RemoveIcon = wrap(Trash2), UploadIcon = wrap(Upload), HeartIcon = wrap(Heart), HomeIcon = wrap(House), PhotoIcon = wrap(ImageIcon), ProductIcon = wrap(Package), SearchIcon = wrap(Search), FilterIcon = wrap(SlidersHorizontal), TagsIcon = wrap(Tags),
  MessageIcon = wrap(MessageSquare), BellIcon = wrap(Bell), AttachIcon = wrap(Paperclip), SendIcon = wrap(Send, true), MoreIcon = wrap(Ellipsis), FlagIcon = wrap(Flag), BanIcon = wrap(Ban), RequestIcon = wrap(FilePenLine);
