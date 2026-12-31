import { EmptyPage } from '../../../../components/empty-page';
import { LogOut } from '../../../../components/log-out';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more'>) {
  const { shopId } = await params;
  return (
    <EmptyPage page="more" text="moreEmpty">
      {shopId !== 'demo' && (
        <div className="mt-6">
          <LogOut className="raised" />
        </div>
      )}
    </EmptyPage>
  );
}
