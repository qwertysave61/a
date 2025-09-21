exports.up = async function(knex) {
  await knex.schema.createTable('carts', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });

  await knex.schema.createTable('cart_items', (table) => {
    table.increments('id').primary();
    table.integer('cart_id').unsigned().notNullable().references('id').inTable('carts').onDelete('CASCADE');
    table.integer('item_id').unsigned().notNullable().references('id').inTable('marketplace_items').onDelete('CASCADE');
    table.integer('quantity').notNullable().defaultTo(1);
    table.decimal('price', 14, 2).notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('orders', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.decimal('total_amount', 14, 2).notNullable();
    table.enum('status', ['pending', 'paid', 'cancelled']).notNullable().defaultTo('pending');
    table.integer('installment_id').unsigned().nullable().references('id').inTable('installments').onDelete('SET NULL');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });

  await knex.schema.createTable('order_items', (table) => {
    table.increments('id').primary();
    table.integer('order_id').unsigned().notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.integer('item_id').unsigned().notNullable().references('id').inTable('marketplace_items').onDelete('CASCADE');
    table.integer('quantity').notNullable().defaultTo(1);
    table.decimal('price', 14, 2).notNullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('order_items');
  await knex.schema.dropTableIfExists('orders');
  await knex.schema.dropTableIfExists('cart_items');
  await knex.schema.dropTableIfExists('carts');
};


