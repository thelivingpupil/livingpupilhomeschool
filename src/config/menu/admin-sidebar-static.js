import {
  AcademicCapIcon,
  AdjustmentsIcon,
  BadgeCheckIcon,
  CashIcon,
  BanIcon,
  ClipboardListIcon,
  CollectionIcon,
  CreditCardIcon,
  HomeIcon,
  NewspaperIcon,
  PencilIcon,
  PlayIcon,
  ShoppingCartIcon,
  UserCircleIcon,
  UsersIcon,
  InboxIcon,
  DocumentIcon,
} from '@heroicons/react/outline';
import { QuestionMarkCircleIcon } from '@heroicons/react/solid';

const adminSidebarMenu = () => [
  {
    name: 'Administration',
    menuItems: [
      {
        name: 'Dashboard',
        icon: HomeIcon,
        path: `/account/admin`,
        showDefault: true,
      },
      {
        name: 'Inquiries',
        icon: QuestionMarkCircleIcon,
        path: `/account/admin/inquiries`,
        showDefault: true,
      },
    ],
  },
  {
    name: 'School Management',
    menuItems: [
      {
        name: 'Users',
        icon: UserCircleIcon,
        path: `/account/admin/users`,
        showDefault: true,
      },
      {
        name: 'Students',
        icon: AcademicCapIcon,
        path: `/account/admin/students`,
        showDefault: true,
      },
      {
        name: 'Cottage Slots',
        icon: AdjustmentsIcon,
        path: `/account/admin/cottage-slots`,
        showDefault: true,
      },
      {
        name: 'Orientation Videos',
        icon: PlayIcon,
        path: `/account/admin/orientation`,
        showDefault: true,
      },
      {
        name: 'Parent Orientation',
        icon: BadgeCheckIcon,
        path: `/account/admin/orientation-progress`,
        showDefault: true,
      },
      {
        name: 'Broadcast',
        icon: InboxIcon,
        path: `/account/admin/broadcast`,
        showDefault: true,
      },
      {
        name: 'Document Request',
        icon: DocumentIcon,
        path: `/account/admin/document-request`,
        showDefault: true,
      },
      {
        name: 'Parent Training',
        icon: UsersIcon,
        path: `/account/admin/parent-training`,
        showDefault: true,
      },
    ],
  },
  {
    name: 'Finance',
    menuItems: [
      {
        name: 'Disabled Grades',
        icon: BanIcon,
        path: `/account/admin/finance/disabled-grades`,
        showDefault: true,
      },
      {
        name: 'Enrollment',
        icon: CreditCardIcon,
        path: `/account/admin/transactions`,
        showDefault: true,
      },
    ],
  },
  {
    name: 'Shop',
    menuItems: [
      {
        name: 'Products',
        icon: ShoppingCartIcon,
        path: `/account/admin/shop/products`,
        showDefault: true,
      },
      {
        name: 'Ledger',
        icon: ClipboardListIcon,
        path: `/account/admin/shop/ledger`,
        showDefault: true,
      },
      {
        name: 'Orders',
        icon: CollectionIcon,
        path: `/account/admin/shop/orders`,
        showDefault: true,
      },
      {
        name: 'Legacy Orders',
        icon: CollectionIcon,
        path: `/account/admin/shop`,
        showDefault: true,
      },
    ],
  },
  {
    name: 'External Links',
    menuItems: [
      {
        name: 'DragonPay',
        icon: CashIcon,
        isExternal: true,
        path: `https://gw.dragonpay.ph`,
        showDefault: true,
      },
      {
        name: 'CMS',
        icon: NewspaperIcon,
        isExternal: true,
        path: `https://cms.livingpupilhomeschool.com`,
        showDefault: true,
      },
      {
        name: 'Blog Content',
        icon: PencilIcon,
        isExternal: true,
        path: `https://notion.so`,
        showDefault: true,
      },
      {
        name: 'Publishing',
        icon: PencilIcon,
        isExternal: true,
        path: `https://vixion.pro`,
        showDefault: true,
      },
    ],
  },
];

export default adminSidebarMenu;
