exports.up = async function(knex) {
  await knex.schema.createTable('marketplace_items', (table) => {
    table.increments('id').primary();
    table.string('title', 255).notNullable();
    table.string('category', 128).notNullable();
    table.text('description').nullable();
    table.decimal('price', 14, 2).notNullable();
    table.boolean('is_available').notNullable().defaultTo(true);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('marketplace_items');
};


