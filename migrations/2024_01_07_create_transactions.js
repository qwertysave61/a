exports.up = async function(knex) {
  await knex.schema.createTable('transactions', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.enum('type', ['deposit', 'withdrawal', 'investment', 'profit', 'transfer']).notNullable();
    table.decimal('amount', 14, 2).notNullable();
    table.enum('status', ['pending', 'completed', 'failed', 'cancelled']).notNullable().defaultTo('completed');
    table.string('description', 1024).nullable();
    table.string('method', 128).nullable();
    table.string('transfer_type', 64).nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
    table.string('notes', 1024).nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('transactions');
};


