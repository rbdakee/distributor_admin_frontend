import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProductsTab } from './ProductsTab';
import { CounterpartiesTab } from './CounterpartiesTab';

/**
 * A26 «Справочники» — товары + контрагенты (доступ: admin).
 *
 * Две вкладки на общем экране. Каждая вкладка самодостаточна: свой список,
 * фильтры (поиск + архив), пагинация, формы создания/редактирования и архивация
 * через soft-delete (`PATCH { archived }`). Mobile-first: таблица→карточки,
 * формы в bottom-sheet, основное действие — Fab.
 */
export function CatalogPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Справочники</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Товары каталога и контрагенты компании
        </p>
      </div>

      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products">Товары</TabsTrigger>
          <TabsTrigger value="counterparties">Контрагенты</TabsTrigger>
        </TabsList>

        <TabsContent value="products">
          <ProductsTab />
        </TabsContent>

        <TabsContent value="counterparties">
          <CounterpartiesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default CatalogPage;
