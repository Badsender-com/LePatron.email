'use strict';

// The first month of a company reads one date per model. Its projection must
// stay an inclusion once Mongoose has added the schema's unselected fields:
// MongoDB refuses a projection that mixes inclusion and exclusion. Checked on
// the query Mongoose would send, without a database.

const mongoose = require('mongoose');
const {
  firstMonthOf,
} = require('../../../packages/server/activity/activity.first-month.js');

describe('the first month of a company', () => {
  let projections;

  beforeEach(() => {
    projections = [];
    jest
      .spyOn(mongoose.Query.prototype, 'exec')
      .mockImplementation(function exec() {
        // What Mongoose does before sending a query: the schema's
        // `select: false` fields join the projection.
        this._applyPaths();
        projections.push({
          model: this.model.modelName,
          fields: { ...this._fields },
        });
        return Promise.resolve(null);
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('asks every model for an inclusion projection only', async () => {
    const companyId = new mongoose.Types.ObjectId();

    await expect(firstMonthOf(companyId)).resolves.toBeNull();

    expect(projections.length).toBeGreaterThan(0);
    projections.forEach(({ model, fields }) => {
      const excluded = Object.keys(fields).filter((key) => fields[key] === 0);
      expect({ model, excluded }).toEqual({ model, excluded: [] });
      expect(fields.createdAt).toBe(1);
    });
  });
});
