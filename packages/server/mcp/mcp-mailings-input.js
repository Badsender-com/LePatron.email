'use strict';

// What list_mailings takes: the filters of the search across accessible
// workspaces, the date it sorts by, and the page.

const { z } = require('zod');
const {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_PAGE,
} = require('../mailing/mailing-search.service.js');

// What an assistant may send: bounded, like every input of this server.
const MAX_NAME_LENGTH = 200;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 100;
const MAX_LOCATIONS = 50;
const MAX_ID_LENGTH = 100;

// The dates a listing sorts by, as the search names them.
const SORT_FIELDS = Object.freeze({
  updated: 'updatedAt',
  created: 'createdAt',
});

const dateFilter = (description) =>
  z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe(`${description} ISO 8601, e.g. 2026-11-04T00:00:00Z.`);
const LOCATION_IDS = z.array(z.string().max(MAX_ID_LENGTH)).max(MAX_LOCATIONS);
const LIST_INPUT = z.object({
  name: z
    .string()
    .max(MAX_NAME_LENGTH)
    .optional()
    .describe('A part of the mailing name, whatever its case and accents.'),
  tags: z
    .array(z.string().max(MAX_TAG_LENGTH))
    .max(MAX_TAGS)
    .optional()
    .describe('At least one of these tags.'),
  workspaceIds: LOCATION_IDS.optional().describe(
    'Workspace ids, from list_workspaces.'
  ),
  folderIds: LOCATION_IDS.optional().describe(
    'Folder ids, from list_workspaces: a folder with its subfolders.'
  ),
  mine: z
    .boolean()
    .optional()
    .describe('true: only the mailings the user created.'),
  author: z
    .string()
    .max(MAX_NAME_LENGTH)
    .optional()
    .describe("A part of the author's name."),
  createdAfter: dateFilter('Created on or after this date.'),
  createdBefore: dateFilter('Created before this instant, excluded.'),
  updatedAfter: dateFilter('Updated on or after this date.'),
  updatedBefore: dateFilter('Updated before this instant, excluded.'),
  sort: z
    .enum(Object.keys(SORT_FIELDS))
    .optional()
    .describe(
      'updated (default): by last update. created: by creation date. Newest first.'
    ),
  oldestFirst: z
    .boolean()
    .optional()
    .describe('true: the oldest first, by the date sorted on.'),
  page: z
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE)
    .optional()
    .describe('The page to read, from 1. Default: 1.'),
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(
      MAX_PAGE_SIZE,
      `A page holds ${MAX_PAGE_SIZE} mailings at most: ask for the next page.`
    )
    .optional()
    .describe(
      `Mailings per page, ${MAX_PAGE_SIZE} at most. Default: ${DEFAULT_PAGE_SIZE}.`
    ),
});
module.exports = { LIST_INPUT, SORT_FIELDS };
