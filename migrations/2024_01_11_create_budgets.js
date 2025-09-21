exports.up = async function(knex) {
  await knex.schema.createTable('budgets', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('category', 128).notNullable();
    table.decimal('limit_amount', 14, 2).notNullable();
    table.date('period_start').notNullable();
    table.date('period_end').notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('budgets');
};


