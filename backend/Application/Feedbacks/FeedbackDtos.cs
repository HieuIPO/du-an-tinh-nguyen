namespace Volunteer.Application.Feedbacks;

public sealed record CreateFeedbackRequest(
    int Rating,
    string Comment);

public sealed record FeedbackDto(
    string Id,
    string ActivityId,
    string ActivityTitle,
    string StudentId,
    string StudentName,
    int Rating,
    string Comment,
    DateTimeOffset CreatedAt);
