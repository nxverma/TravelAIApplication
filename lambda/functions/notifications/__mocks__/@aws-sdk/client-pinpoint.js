module.exports = {
  PinpointClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  SendMessagesCommand: jest.fn((params) => params),
};
