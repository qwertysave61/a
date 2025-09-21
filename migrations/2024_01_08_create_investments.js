exports.up = async function(knex) {
  await knex.schema.createTable('investments', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.enum('type', ['trade', 'real_estate', 'business']).notNullable();
    table.decimal('amount', 14, 2).notNullable();
    table.decimal('expected_return', 8, 4).notNullable().defaultTo(0);
    table.decimal('actual_return', 8, 4).notNullable().defaultTo(0);
    table.enum('status', ['active', 'completed', 'cancelled']).notNullable().defaultTo('active');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('investments');
};


