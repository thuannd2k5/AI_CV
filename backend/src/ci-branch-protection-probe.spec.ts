describe('temporary required CI check probe', () => {
  it('fails intentionally to verify that GitHub blocks merging', () => {
    expect(false).toBe(true);
  });
});
