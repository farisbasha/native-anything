'use client';

import { useTranslation } from 'react-i18next';

const Products = () => {
  const { t } = useTranslation('common');

  return (
    <div className="p-3">
      <p className="text-sm">{t('product-placeholder')}</p>
    </div>
  );
};

export default Products;
