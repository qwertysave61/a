exports.up = async function(knex) {
  await knex.schema.createTable('profit_announcements', (table) => {
    table.increments('id').primary();
    table.enum('investment_type', ['trade', 'real_estate', 'business']).notNullable();
    table.decimal('profit_percentage', 8, 4).notNullable();
    table.text('announcement_text').notNullable();
    table.date('effective_date').nullable();
    table.enum('status', ['active', 'sent', 'archived']).notNullable().defaultTo('active');
    table.integer('created_by').unsigned().nullable().references('id').inTable('admin_users').onDelete('SET NULL');
    table.timestamp('sent_at').nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('profit_announcements');
};


