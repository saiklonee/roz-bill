import { OfflineApp } from '../../components/offline-app';

/**
 * The service worker keeps this page and shows it for every address when there is no internet.
 * So nothing of a person or a shop may be in it.
 */
export default function Page() {
  return <OfflineApp />;
}
