exports.up = async function(knex) {
  await knex.schema.createTable('installments', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.integer('item_id').unsigned().notNullable().references('id').inTable('marketplace_items').onDelete('CASCADE');
    table.integer('duration_months').notNullable();
    table.decimal('total_amount', 14, 2).notNullable();
    table.decimal('monthly_payment', 14, 2).notNullable();
    table.enum('status', ['active', 'completed', 'defaulted', 'cancelled']).notNullable().defaultTo('active');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('installments');
};


