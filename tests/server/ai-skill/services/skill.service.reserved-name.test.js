'use strict';

// The usage skill's name is reserved (ADR 0038, epic #1820): no skill of the
// catalog is created under it, from the back office as through MCP, so that
// none ever hides the usage skill fetch reads by `skill:using-lepatron`.

jest.mock('../../../../packages/server/common/models.common', () => ({
  LePatronSkills: {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
  },
}));

const skillService = require('../../../../packages/server/ai-skill/services/skill.service');
const {
  LePatronSkills,
} = require('../../../../packages/server/common/models.common');

beforeEach(() => jest.clearAllMocks());

// Turned on by #1822 (fetch reads the usage skill, and its name is reserved)
describe.skip('the usage skill’s reserved name', () => {
  it('refuses to create a skill named using-lepatron, and stores nothing', async () => {
    LePatronSkills.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(
      skillService.createSkill(
        { skillId: 'using-lepatron', title: 'Hidden', category: 'qc' },
        '507f1f77bcf86cd799439101'
      )
    ).rejects.toMatchObject({ status: 400 });
    expect(LePatronSkills.create).not.toHaveBeenCalled();
  });
});
