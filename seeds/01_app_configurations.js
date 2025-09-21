exports.seed = async function(knex) {
  // Deletes ALL existing entries
  await knex('app_configurations').del();
  
  // Inserts seed entries
  return knex('app_configurations').insert([
    // App Settings
    {
      config_key: 'app_name',
      config_value: 'IMANUM',
      config_type: 'string',
      description: 'Ilova nomi',
      is_editable: true
    },
    {
      config_key: 'app_version',
      config_value: '1.0.0',
      config_type: 'string',
      description: 'Ilova versiyasi',
      is_editable: true
    },
    {
      config_key: 'app_environment',
      config_value: 'production',
      config_type: 'string',
      description: 'Ilova muhiti',
      is_editable: false
    },
    
    // Financial Settings
    {
      config_key: 'default_commission',
      config_value: '2000',
      config_type: 'number',
      description: 'Standart komissiya (UZS)',
      is_editable: true
    },
    {
      config_key: 'charity_percentage',
      config_value: '5',
      config_type: 'number',
      description: 'Xayriya foizi (%)',
      is_editable: true
    },
    {
      config_key: 'min_investment_amount',
      config_value: '100000',
      config_type: 'number',
      description: 'Minimal investitsiya summa (UZS)',
      is_editable: true
    },
    {
      config_key: 'max_investment_amount',
      config_value: '100000000',
      config_type: 'number',
      description: 'Maksimal investitsiya summa (UZS)',
      is_editable: true
    },
    {
      config_key: 'default_interest_rate',
      config_value: '0',
      config_type: 'number',
      description: 'Standart foiz stavkasi (%) - halol uchun 0',
      is_editable: true
    },
    
    // Security Settings
    {
      config_key: 'password_min_length',
      config_value: '6',
      config_type: 'number',
      description: 'Parol minimal uzunligi',
      is_editable: true
    },
    {
      config_key: 'max_login_attempts',
      config_value: '5',
      config_type: 'number',
      description: 'Maksimal kirish urinishlari',
      is_editable: true
    },
    {
      config_key: 'session_timeout',
      config_value: '3600',
      config_type: 'number',
      description: 'Sessiya muddati (soniya)',
      is_editable: true
    },
    {
      config_key: 'enable_2fa',
      config_value: 'false',
      config_type: 'boolean',
      description: 'Ikki faktorli autentifikatsiyani yoqish',
      is_editable: true
    },
    
    // Feature Flags
    {
      config_key: 'enable_piggy_bank',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Piggy Bank funksiyasini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_installments',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Bo\'lib to\'lash funksiyasini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_marketplace',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Marketplace funksiyasini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_investments',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Investitsiya funksiyasini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_transfers',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Pul o\'tkazish funksiyasini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_budgeting',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Byudjet rejalashtirish funksiyasini yoqish',
      is_editable: true
    },
    
    // Notification Settings
    {
      config_key: 'enable_email_notifications',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Email xabarnomalarini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_sms_notifications',
      config_value: 'true',
      config_type: 'boolean',
      description: 'SMS xabarnomalarini yoqish',
      is_editable: true
    },
    {
      config_key: 'enable_push_notifications',
      config_value: 'true',
      config_type: 'boolean',
      description: 'Push xabarnomalarini yoqish',
      is_editable: true
    },
    
    // UI Settings
    {
      config_key: 'primary_color',
      config_value: '#2E7D32',
      config_type: 'string',
      description: 'Asosiy rang (hex)',
      is_editable: true
    },
    {
      config_key: 'secondary_color',
      config_value: '#1976D2',
      config_type: 'string',
      description: 'Ikkinchi darajali rang (hex)',
      is_editable: true
    },
    {
      config_key: 'language',
      config_value: 'uz',
      config_type: 'string',
      description: 'Standart til',
      is_editable: true
    },
    {
      config_key: 'currency',
      config_value: 'UZS',
      config_type: 'string',
      description: 'Standart valyuta',
      is_editable: true
    },
    {
      config_key: 'timezone',
      config_value: 'Asia/Tashkent',
      config_type: 'string',
      description: 'Vaqt zonasi',
      is_editable: true
    },
    
    // Investment Types Configuration
    {
      config_key: 'investment_types',
      config_value: JSON.stringify([
        {
          name: 'Trade',
          description: 'Halol savdo operatsiyalari',
          minAmount: 100000,
          maxAmount: 10000000,
          expectedReturn: 15,
          riskLevel: 'Medium',
          duration: 12
        },
        {
          name: 'Real Estate',
          description: 'Ko\'chmas mulk investitsiyalari',
          minAmount: 2000000,
          maxAmount: 50000000,
          expectedReturn: 12,
          riskLevel: 'Low',
          duration: 24
        },
        {
          name: 'Business',
          description: 'Biznes loyihalari',
          minAmount: 500000,
          maxAmount: 20000000,
          expectedReturn: 20,
          riskLevel: 'High',
          duration: 18
        }
      ]),
      config_type: 'json',
      description: 'Investitsiya turlari konfiguratsiyasi',
      is_editable: true
    },
    
    // Marketplace Configuration
    {
      config_key: 'marketplace_categories',
      config_value: JSON.stringify([
        'Electronics',
        'Home',
        'Books',
        'Beauty',
        'Fashion',
        'Sports',
        'Automotive',
        'Health'
      ]),
      config_type: 'json',
      description: 'Marketplace kategoriyalari',
      is_editable: true
    },
    
    // Installment Configuration
    {
      config_key: 'installment_months',
      config_value: JSON.stringify([3, 6, 9, 12, 18, 24]),
      config_type: 'json',
      description: 'Bo\'lib to\'lash oylari',
      is_editable: true
    },
    
    // Piggy Bank Configuration
    {
      config_key: 'piggy_bank_discount',
      config_value: '30',
      config_type: 'number',
      description: 'Piggy Bank chegirma foizi (%)',
      is_editable: true
    },
    {
      config_key: 'piggy_bank_max_months',
      config_value: '36',
      config_type: 'number',
      description: 'Piggy Bank maksimal oylar',
      is_editable: true
    }
  ]);
};
