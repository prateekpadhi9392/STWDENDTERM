import {
  BookOpen,
  Building2,
  Gamepad2,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { ExpenseCategory } from '../types/expense';

interface CategoryIconProps {
  category: ExpenseCategory;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'Food':
      return <UtensilsCrossed className={className} aria-hidden="true" />;
    case 'Hostel':
      return <Building2 className={className} aria-hidden="true" />;
    case 'Books':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Entertainment':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'Others':
      return <ShoppingBag className={className} aria-hidden="true" />;
  }
}
