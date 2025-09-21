exports.up = function(knex) {
  return knex.schema.createTable('app_configurations', function(table) {
    table.increments('id').primary();
    table.string('config_key', 100).unique().notNullable();
    table.text('config_value');
    table.enum('config_type', ['string', 'number', 'boolean', 'json']).defaultTo('string');
    table.text('description');
    table.boolean('is_editable').defaultTo(true);
    table.timestamps(true, true);
    
    table.index('config_key');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('app_configurations');
};
