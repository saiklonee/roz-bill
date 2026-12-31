import type { ReactNode } from 'react';
import { DemoShop } from '../../../components/demo-shop';

export default function Layout({ children }: { children: ReactNode }) {
  return <DemoShop>{children}</DemoShop>;
}
