exports.up = async function(knex) {
  await knex.schema.createTable('user_balances', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.decimal('main_balance', 14, 2).notNullable().defaultTo(0);
    table.decimal('investment_balance', 14, 2).notNullable().defaultTo(0);
    table.decimal('piggy_bank_balance', 14, 2).notNullable().defaultTo(0);
    table.decimal('blocked_balance', 14, 2).notNullable().defaultTo(0);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.unique(['user_id']);
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('user_balances');
};


