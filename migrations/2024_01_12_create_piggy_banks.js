exports.up = async function(knex) {
  await knex.schema.createTable('piggy_banks', (table) => {
    table.increments('id').primary();
    table.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.string('goal_name', 255).notNullable();
    table.decimal('goal_amount', 14, 2).notNullable();
    table.decimal('current_amount', 14, 2).notNullable().defaultTo(0);
    table.date('target_date').nullable();
    table.enum('term', ['short', 'medium', 'long']).notNullable().defaultTo('short');
    table.enum('status', ['active', 'completed', 'cancelled']).notNullable().defaultTo('active');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').nullable();
  });
};

exports.down = async function(knex) {
  await knex.schema.dropTableIfExists('piggy_banks');
};


